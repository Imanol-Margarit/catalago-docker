# Catálogo Textil: aplicación Node.js + MongoDB con Docker

Aplicación web (Express) que muestra un catálogo textil a partir de la API de ES-TELA, con carrito, registro de usuarios e historial de pedidos guardados en MongoDB.

Las imágenes están publicadas en GitHub Container Registry:

- `ghcr.io/imanol-margarit/catalogo-app:1.0`: la aplicación
- `ghcr.io/imanol-margarit/catalogo-mongo:1.0`: MongoDB 7.0 con los datos iniciales

## Requisitos

- Docker (con Docker Compose). No hace falta instalar Node.js ni MongoDB.
- Conexión a internet: el catálogo se carga desde la API de ES-TELA.
- El código de cliente y la apikey de la API de ES-TELA.

## Puesta en marcha

```bash
git clone https://github.com/Imanol-Margarit/catalogo-docker.git
cd catalogo-docker
cp .env.example .env     # y edita .env: contraseña de Mongo, código de cliente y apikey
docker compose pull      # descarga las imágenes desde ghcr.io
docker compose up -d     # arranca MongoDB y la aplicación
```

Abre http://localhost:3000

Usuario de prueba: `prueba@gmail.com` (contraseña: la que te indique el autor).

## Parar

```bash
docker compose down      # para y borra los contenedores (los datos se conservan)
docker compose down -v   # además BORRA los datos (vuelven los iniciales)
```