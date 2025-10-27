# Migraciones de TypeORM

Este proyecto utiliza TypeORM para gestionar las migraciones de base de datos.

## Ubicación

Las migraciones se encuentran en: `src/config/db/migrations/`

## Configuración

El archivo de configuración de TypeORM se encuentra en: `src/config/db/data-source.ts`

## Comandos disponibles

### Generar una migración automáticamente

Genera una migración basada en los cambios detectados en las entidades:

```bash
npm run migration:generate -- src/config/db/migrations/NombreDeLaMigracion
```

Ejemplo:
```bash
npm run migration:generate -- src/config/db/migrations/CreateUsersTable
```

### Crear una migración vacía

Crea un archivo de migración vacío para escribir manualmente:

```bash
npm run migration:create -- src/config/db/migrations/NombreDeLaMigracion
```

### Ejecutar migraciones pendientes

Ejecuta todas las migraciones que no se han aplicado:

```bash
npm run migration:run
```

### Revertir la última migración

Revierte la última migración ejecutada:

```bash
npm run migration:revert
```

### Ver el estado de las migraciones

Muestra qué migraciones se han ejecutado:

```bash
npm run migration:show
```

## Importante

- **Desactiva `synchronize`**: En el archivo `src/app.module.ts`, asegúrate de que `synchronize: false` en producción para usar migraciones en lugar de sincronización automática.
- **Revisa las migraciones**: Siempre revisa las migraciones generadas automáticamente antes de ejecutarlas.
- **No modifiques migraciones ejecutadas**: Una vez que una migración se ha ejecutado en producción, no la modifiques. Crea una nueva migración para realizar cambios adicionales.

## Workflow recomendado

1. Modifica tus entidades TypeORM
2. Genera una migración: `npm run migration:generate -- src/config/db/migrations/DescripcionDelCambio`
3. Revisa la migración generada
4. Ejecuta la migración: `npm run migration:run`
5. Si algo sale mal, revierte: `npm run migration:revert`

