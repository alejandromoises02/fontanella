# Proposal

## Why

Todas las funcionalidades del sistema (sesión, reservas, administración, métricas) dependen de un catálogo persistido de instalaciones, salas, empresas y usuarios. Además, las garantías críticas del sistema viven en la base de datos (D14), por lo que se necesita desde el inicio un entorno de tests de integración contra PostgreSQL real. Este es el primer change con comportamiento y habilita a todos los siguientes.

## What Changes

- Se crea el paquete `apps/api` (TypeScript, ESM, Vitest), que hasta ahora no existe en el monorepo.
- Se agrega la conexión a la base con Kysely y un runner de migraciones (D5).
- Primera migración con las tablas `facilities`, `rooms`, `companies` y `users`, con las columnas, claves, unicidades y checks definidos en D16.
- Seed base idempotente: instalaciones, salas, empresas, un usuario cliente por empresa y un administrador (D16, impacto en D4).
- Harness de tests de integración con Testcontainers: un PostgreSQL 18 efímero por corrida, con las migraciones aplicadas y aislamiento de datos entre tests (D14).
- Scripts en la raíz para migrar y sembrar la base local de Docker Compose.

## Capabilities

### New Capabilities

- `catalog`: reglas de persistencia de instalaciones, salas, empresas y usuarios (identidad, unicidad, valores válidos, baja lógica de empresas, coherencia entre rol y empresa).
- `demo-seed`: contenido mínimo de la base para usar y demostrar el sistema, y su ejecución repetible sin duplicar datos.

### Modified Capabilities

Ninguna.

## Impact

- **Código nuevo:** `apps/api` (conexión, migraciones, seed, tipos de la base, harness de tests).
- **Dependencias nuevas en `apps/api`:** `kysely`, `pg`, `vitest`, `testcontainers` / `@testcontainers/postgresql`, `tsx` y tipos de `pg`.
- **Raíz:** nuevos scripts `db:migrate` y `db:seed`; `pnpm test` y `pnpm typecheck` empiezan a ejecutar `apps/api`.
- **CI:** los tests de integración requieren Docker; el runner `ubuntu-latest` de GitHub Actions lo incluye.
- **Sin cambios de API HTTP:** Fastify llega en el change 3 (`api-foundation`).
- **Fuera de alcance:** tabla `bookings` (change 2), datos históricos de demostración (change 13).
