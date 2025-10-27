# API de Gestión de Archivos e Imágenes

API RESTful construida con NestJS para la gestión de archivos, búsqueda de imágenes externas y autenticación de usuarios.

## 🚀 Características

- **Autenticación JWT**: Registro, login, recuperación de contraseña
- **Gestión de Archivos**: Subida, descarga, renombrado y generación de URLs públicas
- **Búsqueda de Imágenes**: Integración con Unsplash para búsqueda e importación de imágenes
- **Almacenamiento S3**: Compatible con AWS S3 y LocalStack
- **Base de Datos**: PostgreSQL con TypeORM
- **Documentación**: Swagger/OpenAPI integrado
- **Seguridad**: Helmet, CORS, validación de datos, verificación de propiedad de archivos
- **Testing**: Pruebas unitarias y de integración (e2e)

## 📋 Requisitos Previos

- Node.js >= 18.x
- Docker y Docker Compose
- npm o yarn

## 🛠️ Tecnologías

- **Framework**: NestJS 11.x
- **Base de Datos**: PostgreSQL 15
- **ORM**: TypeORM
- **Autenticación**: Passport JWT
- **Almacenamiento**: AWS SDK S3
- **Validación**: class-validator, class-transformer
- **Testing**: Jest, Supertest
- **Documentación**: Swagger

## 📦 Instalación

1. **Clonar el repositorio**
   ```bash
   git clone <repository-url>
   cd api
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Configurar variables de entorno**

   Crear un archivo `.env` en la raíz del proyecto:
   ```env
    # Application
    NODE_ENV=development
    PORT=
    API_PREFIX=
    CORS_ORIGINS=*
    
    # Database
    DB_HOST=
    DB_PORT=
    DB_USERNAME=
    DB_PASSWORD=
    DB_DATABASE=
    
    # JWT
    JWT_SECRET=
    JWT_EXPIRATION=
    
    # S3 / Localstack
    AWS_ENDPOINT=
    AWS_REGION=
    AWS_ACCESS_KEY_ID=
    AWS_SECRET_ACCESS_KEY=
    S3_BUCKET=
    
    # Unsplash
    UNSPLASH_ACCESS_KEY=
    
    # Email (for password reset)
    SMTP_HOST=
    SMTP_PORT=
    SMTP_USER=
    SMTP_PASSWORD=
    EMAIL_FROM=
    
    # File Upload
    MAX_FILE_SIZE=10485760
    SIGNED_URL_EXPIRATION=3600

   ```

4. **Iniciar servicios con Docker**
   ```bash
   docker-compose up -d
   ```

   Esto iniciará:
   - PostgreSQL en el puerto 5432
   - LocalStack (S3) en el puerto 4566
   - La API en el puerto 3000

## 🚀 Uso

### Desarrollo

```bash
# Modo desarrollo con hot-reload
npm run dev

# Modo debug
npm run debug
```

### Producción

```bash
# Compilar
npm run build

# Ejecutar
npm run prod
```

### Migraciones de Base de Datos

```bash
# Generar migración automáticamente
npm run migration:generate src/config/db/migrations/MigrationName

# Crear migración vacía
npm run migration:create src/config/db/migrations/MigrationName

# Ejecutar migraciones
npm run migration:run

# Revertir última migración
npm run migration:revert

# Ver estado de migraciones
npm run migration:show
```

## 🧪 Testing

```bash
# Pruebas unitarias
npm test

# Pruebas en modo watch
npm run test:watch

# Pruebas con cobertura
npm run test:cov

# Pruebas e2e
npm run test:e2e

# Configurar base de datos de pruebas
npm run test:e2e:setup
```

## 📚 Documentación API

Una vez que la aplicación esté en ejecución, accede a la documentación Swagger en:

```
http://localhost:3000/api/docs
```

### Endpoints Principales

#### Autenticación

- `POST /api/auth/register` - Registrar nuevo usuario
- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/forgot-password` - Solicitar recuperación de contraseña
- `POST /api/auth/reset-password` - Restablecer contraseña

#### Archivos (requiere autenticación)

- `POST /api/files/upload` - Subir archivo
- `GET /api/files/:id/download` - Descargar archivo
- `PATCH /api/files/:id/rename` - Renombrar archivo
- `GET /api/files/:id/public-url` - Generar URL pública temporal

#### Imágenes (requiere autenticación)

- `GET /api/images/search` - Buscar imágenes en Unsplash
- `POST /api/images/import` - Importar imagen desde URL externa

## 🏗️ Estructura del Proyecto

```
api/
├── src/
│   ├── auth/              # Módulo de autenticación
│   │   ├── dto/           # DTOs de autenticación
│   │   ├── guards/        # Guards JWT
│   │   ├── services/      # Servicio de email
│   │   └── strategies/    # Estrategia JWT
│   ├── common/            # Módulo común
│   │   ├── decorators/    # Decoradores personalizados
│   │   ├── filters/       # Filtros de excepción
│   │   ├── interceptors/  # Interceptores de logging
│   │   └── services/      # Servicios compartidos
│   ├── config/            # Configuración
│   │   └── db/            # Configuración de base de datos y migraciones
│   ├── files/             # Módulo de gestión de archivos
│   │   ├── dto/           # DTOs de archivos
│   │   ├── entities/      # Entidad File
│   │   └── services/      # Servicio S3
│   ├── images/            # Módulo de imágenes
│   │   ├── dto/           # DTOs de imágenes
│   │   └── services/      # Servicios Unsplash y HTTP Stream
│   └── users/             # Módulo de usuarios
│       ├── dto/           # DTOs de usuarios
│       └── entities/      # Entidad User
├── test/                  # Pruebas e2e
├── scripts/               # Scripts de utilidades
├── docker-compose.yml     # Configuración Docker
└── package.json
```

## 🔒 Seguridad

- Autenticación basada en JWT
- Validación de datos con class-validator
- Helmet para headers de seguridad HTTP
- CORS configurable
- Verificación de propiedad de archivos
- Sanitización de nombres de archivo
- Límite de tamaño de archivos

## 🐳 Docker

El proyecto incluye una configuración completa de Docker Compose con:

- **API**: Aplicación NestJS
- **PostgreSQL**: Base de datos
- **LocalStack**: Emulador de AWS S3 para desarrollo local

```bash
# Iniciar todos los servicios
docker-compose up -d

# Ver logs
docker-compose logs -f

# Detener servicios
docker-compose down

# Detener y eliminar volúmenes
docker-compose down -v
```

## 🔧 Scripts Disponibles

- `npm run build` - Compilar la aplicación
- `npm run format` - Formatear código con Prettier
- `npm start` - Iniciar la aplicación
- `npm run dev` - Modo desarrollo con hot-reload
- `npm run debug` - Modo debug
- `npm run prod` - Ejecutar en producción
- `npm run lint` - Ejecutar ESLint
- `npm test` - Ejecutar pruebas unitarias
- `npm run test:watch` - Pruebas en modo watch
- `npm run test:cov` - Pruebas con cobertura
- `npm run test:e2e` - Pruebas de integración

## 📝 Configuración de Producción

Para desplegar en producción:

1. **Variables de entorno**: Actualizar todas las credenciales y claves secretas
2. **Base de datos**: Configurar PostgreSQL en servidor de producción
3. **S3**: Usar AWS S3 real en lugar de LocalStack
4. **HTTPS**: Configurar certificados SSL/TLS
5. **CORS**: Configurar orígenes permitidos específicos
6. **Migraciones**: Ejecutar migraciones antes del despliegue

```bash
# Compilar para producción
npm run build

# Ejecutar migraciones
npm run migration:run

# Iniciar aplicación
npm run prod
```

## 👥 Autor

Bryan Estrada (Bxtard)