# Design

## Context

El change 0 dejó el monorepo con pnpm workspaces (`apps/*`, `packages/*`), un `tsconfig.base.json` estricto, ESLint, Prettier, CI y un servicio `db` con PostgreSQL 18 en Docker Compose. Todavía no existe ningún paquete en `apps/` ni hay Vitest instalado. Las decisiones de base de datos (D1, D5), modelo (D16) y testing (D14) ya están tomadas en `docs/decisions.md`; este documento define cómo se materializan.

## Goals / Non-Goals

**Goals:**

- Dejar `apps/api` listo para recibir Fastify (change 3) sin reestructurar.
- Migraciones en SQL legible, versionadas y aplicadas igual en la base local y en los tests.
- Un harness de integración reutilizable por todos los changes de backend, incluidos los tests de concurrencia del change 7.

**Non-Goals:**

- Migraciones reversibles (`down`).
- Servidor HTTP, configuración de entorno de la aplicación completa o logger.
- Generación automática de tipos desde la base.

## Decisions

### 1. Estructura de `apps/api`

```
apps/api/
  migrations/                 → archivos .sql numerados (0001_catalog.sql)
  src/
    shared/database/
      connection.ts           → createDatabase(url): Kysely<Database>
      schema.ts               → interfaz Database (tipos de las tablas)
      migrate.ts              → runner de migraciones (función + CLI)
    seed/
      demo-seed.ts            → seed base (función + CLI)
  test/
    global-setup.ts           → contenedor PostgreSQL + migraciones
    database.ts               → helpers: obtener conexión, limpiar tablas
```

Sigue D10: lo transversal de base de datos vive en `shared/`; los módulos por feature llegan en los changes siguientes. El paquete es ESM y ejecuta TypeScript con `tsx` para los scripts de CLI.

### 2. Migraciones: archivos `.sql` con el `Migrator` de Kysely

Un `MigrationProvider` propio lee `migrations/*.sql` en orden lexicográfico y ejecuta cada archivo dentro de la transacción del `Migrator`. Kysely aporta el registro de migraciones aplicadas (`kysely_migration`) y el lock contra ejecuciones simultáneas.

- **Por qué:** D5 fija migraciones en SQL. El exclusion constraint y los rangos del change 2 se expresan mejor en SQL puro que con el schema builder.
- **Alternativa descartada:** migraciones en TypeScript con `sql\`...\`` y `FileMigrationProvider`. Funcionan, pero mezclan SQL dentro de strings de TypeScript y dependen del import dinámico de archivos `.ts`.
- **Alternativa descartada:** herramientas externas (`node-pg-migrate`, `dbmate`). Agregan una dependencia y un formato más sin beneficio frente al `Migrator` que ya trae Kysely.
- **Seguridad:** el contenido de los archivos se ejecuta con `sql.raw`, lo que es aceptable porque proviene del repositorio y nunca del usuario (D17 prohíbe `sql.raw` solo con datos del usuario).

Solo migraciones hacia adelante. Para volver atrás en desarrollo se recrea la base (`docker compose down -v`).

### 3. Esquema

Se implementa D16 tal cual para las cuatro tablas, con estas precisiones:

- `role` como `text` con `CHECK (role IN ('client', 'admin'))` en lugar de un tipo `enum` de Postgres: agregar valores a un `CHECK` es una migración trivial y los tipos de TypeScript salen de una unión literal.
- Unicidad de email sin distinguir mayúsculas: índice único sobre `lower(email)`. D16 solo dice "único"; se agrega la insensibilidad a mayúsculas por coherencia con el nombre de empresa (supuesto registrado en la spec).
- Unicidad de empresa activa: índice único parcial sobre `lower(name) WHERE deleted_at IS NULL`.
- `gen_random_uuid()` es nativo desde PostgreSQL 13; no se requiere `pgcrypto`.
- Las FK no usan `ON DELETE CASCADE`: las empresas se dan de baja de forma lógica y nada se borra físicamente.

### 4. Tipos de la base escritos a mano

`schema.ts` declara la interfaz `Database` con `Generated<>` para las columnas con default.

- **Por qué:** son cuatro tablas (cinco con el change 2) y cambian poco.
- **Alternativa descartada:** `kysely-codegen`, que requiere una base levantada para generar tipos y agrega un paso a cada migración.
- **Riesgo:** desincronización entre SQL y tipos → los tests de integración insertan y leen cada tabla a través de Kysely, por lo que un tipo incorrecto rompe el `typecheck` o el test.

### 5. Harness de integración con Testcontainers

- `globalSetup` de Vitest levanta un `PostgreSqlContainer` con la imagen `postgres:18-alpine` (la misma del Docker Compose), aplica las migraciones con el mismo runner de producción y publica la URL de conexión con `provide`/`inject`.
- Los archivos de test corren en serie (`fileParallelism: false`) contra ese único contenedor.
- Antes de cada test se ejecuta `TRUNCATE ... RESTART IDENTITY CASCADE` sobre las tablas de datos (no sobre `kysely_migration`).
- **Por qué truncar y no revertir una transacción por test:** los tests de concurrencia del change 7 necesitan varias conexiones con commits reales; una transacción envolvente no los soporta.
- **Alternativa descartada:** una base por archivo de test (clonada desde una plantilla). Permite paralelismo, pero agrega complejidad que hoy no se justifica. Queda como mejora si la suite se vuelve lenta.

### 6. Seed idempotente con identificadores fijos

El seed inserta registros con UUID fijos definidos en el código, con `INSERT ... ON CONFLICT DO NOTHING`, dentro de una transacción.

- **Por qué:** re-ejecutarlo no duplica ni cambia identificadores, y los ids estables sirven para el E2E y para el seed histórico del change 13.
- **Alternativa descartada:** borrar y recrear los datos en cada ejecución. Cambiaría ids y rompería las reservas existentes a partir del change 2.

Contenido: dos instalaciones, dos o tres salas por instalación con capacidades distintas y tiempo de preparación `0`, cuatro empresas (pensadas para los perfiles de D7 en el change 13), un cliente por empresa y un administrador.

### 7. Configuración

`DATABASE_URL` es la única variable. Los scripts `db:migrate` y `db:seed` la leen del `.env` de la raíz con `--env-file-if-exists` de Node y fallan con un mensaje claro si no está definida. No hay valor por defecto.

## Risks / Trade-offs

- [Los tests requieren Docker] → El runner `ubuntu-latest` de GitHub Actions trae Docker; en local ya es requisito por D3. Si Docker no está disponible, el `globalSetup` falla con el error de Testcontainers.
- [Primera corrida lenta por la descarga de la imagen] → Es la misma imagen del Docker Compose, normalmente ya presente en local.
- [Tests en serie] → Aceptable con la cantidad de tests prevista; ver alternativa en la decisión 5.
- [Tipos a mano] → Ver mitigación en la decisión 4.
- [Sin `down`] → La base de desarrollo es descartable; en producción el camino estándar es una migración correctiva hacia adelante.

## Migration Plan

1. `pnpm db:up` (Postgres local).
2. `pnpm db:migrate` aplica `0001_catalog.sql`.
3. `pnpm db:seed` carga los datos base.

No hay datos previos que migrar.
