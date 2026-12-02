# Catálogo Textil: aplicación Node.js + MongoDB con Docker

Aplicación web (Express) que muestra un catálogo textil a partir de la API de ES-TELA, con carrito, registro de usuarios e historial de pedidos guardados en MongoDB.

Las imágenes están publicadas en GitHub Container Registry:

- `ghcr.io/imanol-margarit/catalogo-app:1.0`: la aplicación
- `ghcr.io/imanol-margarit/catalogo-mongo:1.0`: MongoDB 7.0 con los datos iniciales

## Requisitos

- Docker con Docker Compose (en Windows, Docker Desktop abierto). No hace falta instalar Node.js ni MongoDB.
- Git.
- Conexión a internet: el catálogo se carga desde la API de ES-TELA.
- El código de cliente y la apikey de la API de ES-TELA.
- El puerto 3000 libre.

## Puesta en marcha

Los comandos funcionan igual en Linux (terminal) y en Windows (PowerShell), salvo donde se indica.

### 1. Descargar el proyecto

```bash
git clone https://github.com/Imanol-Margarit/catalogo-docker.git
cd catalogo-docker
```

### 2. Crear el archivo de configuración `.env`

Se crea a partir de la plantilla `.env.example`:

```bash
cp .env.example .env
```

Ábrelo para editarlo:

```bash
nano .env        # Linux
notepad .env     # Windows
```

Rellena las cuatro variables y guarda:

| Variable | Qué poner |
|---|---|
| `MONGO_USER` | Usuario administrador de MongoDB. Puede quedarse como `admin` |
| `MONGO_PASSWORD` | Una contraseña inventada para MongoDB. Sin los caracteres `@ : / ? #` |
| `ESTELA_CLI` | El código de cliente de la API de ES-TELA |
| `ESTELA_APIKEY` | La apikey de la API de ES-TELA |

El archivo `.env` contiene contraseñas, por eso no está en el repositorio.

### 3. Descargar las imágenes y arrancar

```bash
docker compose pull      # descarga las imágenes desde ghcr.io
docker compose up -d     # arranca MongoDB y la aplicación
```

### 4. Comprobar que está en marcha

```bash
docker compose ps
```

Espera unos segundos hasta que `mongo` aparezca como `healthy` y `app` como `Up`. La aplicación no arranca hasta que MongoDB está listo.

### 5. Abrir la aplicación

Abre http://localhost:3000

La base de datos ya incluye un usuario de prueba con un pedido en su historial:

- **Email:** `prueba@gmail.com`
- **Contraseña:** `CONTRASEÑA_DE_PRUEBA`

## Parar

```bash
docker compose down      # para y borra los contenedores (los datos se conservan)
docker compose down -v   # además BORRA los datos (vuelven los iniciales)
```

## Problemas habituales

- **`Falta MONGO_USER en .env`** (o cualquier otra variable): no existe el archivo `.env` o falta esa variable. Revisa el paso 2.
- **El catálogo no carga productos:** revisa `ESTELA_CLI` y `ESTELA_APIKEY` en el `.env` y la conexión a internet. Después, `docker compose up -d` para aplicar los cambios.
- **La aplicación no conecta con MongoDB después de cambiar `MONGO_PASSWORD`:** la contraseña se fija la primera vez que arranca MongoDB. Ejecuta `docker compose down -v` y vuelve a arrancar.
- **`port is already allocated`:** otro programa está usando el puerto 3000. Ciérralo y repite `docker compose up -d`.