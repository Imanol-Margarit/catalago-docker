# 1. Imagen base: Linux Alpine con Node.js 26
FROM node:26-alpine
LABEL org.opencontainers.image.source=https://github.com/Imanol-Margarit/catalogo-docker

# 2. Carpeta de trabajo dentro de la imagen
WORKDIR /app

# 3. Primero solo las dependencias, e instalarlas
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# 4. Después, el resto del código
COPY . .

# 5. Usuario sin privilegios
USER node

# 6. Puerto en el que escucha la app
EXPOSE 3000

# 7. Comando de arranque
CMD ["node", "server.js"]