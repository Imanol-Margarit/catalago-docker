#!/bin/bash
# Se ejecuta SOLO la primera vez que arranca el contenedor (volumen vacío).
# Importa usuarios.json y pedidos.json en la base de datos "catalogo".
set -e

mongoimport \
  --username "$MONGO_INITDB_ROOT_USERNAME" \
  --password "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin \
  --db catalogo --collection usuarios \
  --jsonArray --file /docker-entrypoint-initdb.d/usuarios.json

mongoimport \
  --username "$MONGO_INITDB_ROOT_USERNAME" \
  --password "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin \
  --db catalogo --collection pedidos \
  --jsonArray --file /docker-entrypoint-initdb.d/pedidos.json