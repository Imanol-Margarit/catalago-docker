# MongoDB 7.0
FROM mongo:7.0
LABEL org.opencontainers.image.source=https://github.com/Imanol-Margarit/catalago-docker

# Los datos y el script de carga, en la carpeta que MongoDB ejecuta al inicializarse
COPY usuarios.json pedidos.json 01-importar-datos.sh /docker-entrypoint-initdb.d/