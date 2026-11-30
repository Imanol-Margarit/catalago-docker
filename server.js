const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { MongoClient } = require('mongodb');

const PORT = process.env.PORT || 3000;
const { MONGODB_URI, ESTELA_CLI, ESTELA_APIKEY } = process.env;

const faltan = ['MONGODB_URI', 'ESTELA_CLI', 'ESTELA_APIKEY'].filter(v => !process.env[v]);
if (faltan.length > 0) {
    console.error(`Faltan las variables: ${faltan.join(', ')}. Copia .env.example como .env y revísalo.`);
    process.exit(1);
}

let usuarios;
let sesiones;
let pedidos;

async function conectarBD() {
    const cliente = new MongoClient(MONGODB_URI);
    await cliente.connect();
    const bd = cliente.db();

    usuarios = bd.collection('usuarios');
    sesiones = bd.collection('sesiones');
    pedidos = bd.collection('pedidos');

    await usuarios.createIndex({ email: 1 }, { unique: true });
    await sesiones.createIndex({ token: 1 }, { unique: true });
    await sesiones.createIndex({ creada: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });
    await pedidos.createIndex({ email: 1, fecha: -1 });

    console.log('Conectado a MongoDB');
}

function cifrar(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function verificar(password, guardado) {
    const [salt, hash] = guardado.split(':');
    const prueba = crypto.scryptSync(password, salt, 64);
    return crypto.timingSafeEqual(prueba, Buffer.from(hash, 'hex'));
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const RECURSOS_PERMITIDOS =
    /^(familias|stocks|productosEnSubfamilia\/[A-Za-z0-9]+|producto\/[A-Za-z0-9]+|articulo\/[0-9]+)$/;

async function llamarEstela(recurso, webp = false) {
    let url = `https://www.es-tela.com/api/?r=es/${recurso}&cli=${ESTELA_CLI}&apikey=${ESTELA_APIKEY}`;
    if (webp) url += '&tipoimg=webp';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`ES-TELA ha respondido ${res.status}`);
    return res.json();
}

app.get(/^\/api\/estela\/(.+)$/, async (req, res) => {
    const recurso = req.params[0];
    if (!RECURSOS_PERMITIDOS.test(recurso)) {
        return res.status(400).json({ error: 'Petición no válida.' });
    }
    try {
        res.json(await llamarEstela(recurso, req.query.tipoimg === 'webp'));
    } catch {
        res.status(502).json({ error: 'No se ha podido conectar con la API.' });
    }
});

function usuarioPublico(u) {
    return { nombre: u.nombre, email: u.email };
}

async function crearSesion(email) {
    const token = crypto.randomBytes(32).toString('hex');
    await sesiones.insertOne({ token, email, creada: new Date() });
    return token;
}

async function requerirSesion(req, res, next) {
    try {
        const token = (req.headers.authorization || '').replace(/^Bearer\s+/, '');
        const sesion = token && await sesiones.findOne({ token });
        const usuario = sesion && await usuarios.findOne({ email: sesion.email });
        if (!usuario) {
            return res.status(401).json({ error: 'Tienes que iniciar sesión.' });
        }
        req.usuario = usuario;
        req.token = token;
        next();
    } catch {
        res.status(500).json({ error: 'Error del servidor.' });
    }
}

app.post('/api/registro', async (req, res) => {
    const nombre = String(req.body.nombre || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!nombre) return res.status(400).json({ error: 'Escribe tu nombre.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'El email no es válido.' });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    try {
        const usuario = { nombre, email, password: cifrar(password), creado: new Date() };
        await usuarios.insertOne(usuario);
        const token = await crearSesion(email);
        res.status(201).json({ token, usuario: usuarioPublico(usuario) });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: 'Ya existe una cuenta con este email.' });
        }
        res.status(500).json({ error: 'Error del servidor.' });
    }
});

app.post('/api/login', async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    try {
        const usuario = await usuarios.findOne({ email });
        if (!usuario || !verificar(password, usuario.password)) {
            return res.status(401).json({ error: 'Email o contraseña incorrectos.' });
        }
        const token = await crearSesion(email);
        res.json({ token, usuario: usuarioPublico(usuario) });
    } catch {
        res.status(500).json({ error: 'Error del servidor.' });
    }
});

app.post('/api/logout', requerirSesion, async (req, res) => {
    try {
        await sesiones.deleteOne({ token: req.token });
        res.json({ ok: true });
    } catch {
        res.status(500).json({ error: 'Error del servidor.' });
    }
});

app.get('/api/yo', requerirSesion, (req, res) => {
    res.json({ usuario: usuarioPublico(req.usuario) });
});

app.post('/api/pedidos', requerirSesion, async (req, res) => {
    const lineas = Array.isArray(req.body.lineas) ? req.body.lineas : [];
    if (lineas.length === 0) {
        return res.status(400).json({ error: 'El carrito está vacío.' });
    }

    let detalle;
    try {
        detalle = [];
        for (const linea of lineas) {
            const ref = String(linea.refArticulo || '');
            const cantidad = Number(linea.cantidad);
            if (!/^[0-9]+$/.test(ref) || !Number.isInteger(cantidad) || cantidad < 1) {
                return res.status(400).json({ error: 'Hay una línea del carrito que no es válida.' });
            }

            const art = await llamarEstela(`articulo/${ref}`);
            const stock = Number(art.disponible);
            const nombre = `${art.descripcion} (${art.descTalla}, ${art.descColor})`;

            if (stock === 0) {
                return res.status(409).json({ error: `${nombre} ya no tiene stock.` });
            }
            if (stock < 25 && cantidad > stock) {
                return res.status(409).json({ error: `De ${nombre} solo quedan ${stock} unidades.` });
            }

            const pvp = Number(art.pvp);
            detalle.push({
                refArticulo: ref,
                descripcion: art.descripcion,
                descTalla: art.descTalla,
                descColor: art.descColor,
                pvp,
                cantidad,
                subtotal: Math.round(pvp * cantidad * 100) / 100
            });
        }
    } catch {
        return res.status(502).json({ error: 'No se ha podido comprobar el stock con la API.' });
    }

    try {
        const total = Math.round(detalle.reduce((s, d) => s + d.subtotal, 0) * 100) / 100;
        const pedido = {
            id: crypto.randomUUID(),
            email: req.usuario.email,
            fecha: new Date(),
            lineas: detalle,
            total
        };
        await pedidos.insertOne({ ...pedido });
        res.status(201).json({ pedido });
    } catch {
        res.status(500).json({ error: 'No se ha podido guardar el pedido.' });
    }
});

app.get('/api/pedidos', requerirSesion, async (req, res) => {
    try {
        const lista = await pedidos
            .find({ email: req.usuario.email }, { projection: { _id: 0 } })
            .sort({ fecha: -1 })
            .toArray();
        res.json({ pedidos: lista });
    } catch {
        res.status(500).json({ error: 'Error del servidor.' });
    }
});

conectarBD()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Aplicación disponible en http://localhost:${PORT}`);
        });
    })
    .catch(err => {
        console.error('No se ha podido conectar con MongoDB:', err.message);
        process.exit(1);
    });