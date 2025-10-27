FROM node:18-alpine AS builder

WORKDIR /app

# Copia solo package files para aprovechar caché
COPY package*.json ./
COPY tsconfig*.json ./
COPY nest-cli.json ./

# Instala TODAS las dependencias (incluyendo devDependencies para compilar)
RUN npm ci

# Copia el código fuente
COPY . .

# Compila TypeScript
RUN npm run build

# Imagen de producción
FROM node:18-alpine

WORKDIR /app

# Instala solo dependencias de producción
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Copia el build compilado desde la etapa builder
COPY --from=builder /app/dist ./dist

# Expone el puerto
EXPOSE 3000

# Comando de inicio - NestJS compila en dist/src/main.js
CMD ["node", "dist/src/main.js"]
