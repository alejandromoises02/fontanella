# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Paquete `apps/api` y harness de integración

Commit propuesto: `build(api): scaffold api package with kysely and testcontainers harness`

- [x] 1.1 Crear `apps/api` (`package.json` ESM con scripts `test`, `typecheck` y `db:migrate`; `tsconfig.json` que extiende `tsconfig.base.json`) e instalar `kysely`, `pg`, `@types/pg`, `tsx`, `vitest`, `testcontainers` y `@testcontainers/postgresql` en versiones verificadas con Context7 o npm; verificar con `pnpm install` y `pnpm --filter @fontanella/api typecheck`
- [x] 1.2 Implementar `createDatabase(url)` y el runner de migraciones con `MigrationProvider` sobre `migrations/*.sql` (design, decisiones 2 y 7); verificar que falla con un mensaje claro si falta `DATABASE_URL`
- [x] 1.3 Configurar Vitest con `globalSetup` (contenedor `postgres:18-alpine`, migraciones, `provide` de la URL), `fileParallelism: false` y el helper que trunca las tablas de datos antes de cada test; verificar con un test de humo que se conecta al contenedor y encuentra la tabla `kysely_migration` (RED: sin harness, el test no obtiene conexión)
- [x] 1.4 Agregar en la raíz el script `db:migrate` que delega en `apps/api` (`db:seed` se agrega en la tarea 3.2); verificar con `pnpm db:up && pnpm db:migrate` contra la base local
- [x] 1.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Esquema del catálogo

Commit propuesto: `feat(api): add catalog schema migration`

- [x] 2.1 Escribir los tests de integración de identificadores y fechas de creación (spec `catalog`, requisito "Identificadores no adivinables") y registrar el RED
- [x] 2.2 Escribir los tests de `facilities` y `rooms` (nombre único de instalación, sala con instalación existente, nombre único por instalación, capacidad positiva, tiempo de preparación) y registrar el RED
- [x] 2.3 Escribir los tests de `companies` (nombre único entre activas sin distinguir mayúsculas, baja lógica) y registrar el RED
- [x] 2.4 Escribir los tests de `users` (rol válido, coherencia rol–empresa, email único sin distinguir mayúsculas) y registrar el RED
- [x] 2.5 Crear `migrations/0001_catalog.sql` con las cuatro tablas, checks e índices de D16 y del design (decisión 3), y la interfaz `Database` en `schema.ts`; verificar que los tests 2.1 a 2.4 pasan (GREEN)
- [x] 2.6 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde, y `pnpm db:migrate` contra la base local

## 3. Seed base

Commit propuesto: `feat(api): add idempotent demo seed`

- [x] 3.1 Escribir los tests de integración de la spec `demo-seed` (instalaciones y salas, empresas y usuarios, seed repetible con ids estables) y registrar el RED
- [x] 3.2 Implementar `demo-seed.ts` y los scripts `db:seed` (raíz y `apps/api`) con UUID fijos, `ON CONFLICT DO NOTHING` y transacción (design, decisión 6); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar `pnpm db:seed` dos veces contra la base local sin errores ni duplicados
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.2 | `test/connection.test.ts` | `Cannot find module '../src/shared/database/connection.js'`: no existía `readDatabaseUrl` |
| 1.3 | `test/harness.test.ts` | `Cannot find module './database.js'`: no existía el harness (`useTestDatabase`, `globalSetup`) |
| 2.1 | `test/catalog/identity.test.ts` | `relation "facilities" does not exist`: no existía la migración del catálogo |
| 2.2 | `test/catalog/facilities-and-rooms.test.ts` | `relation "facilities"` / `"rooms" does not exist`: se esperaban los códigos `23502`, `23503`, `23505` y `23514` con el nombre de cada constraint |
| 2.3 | `test/catalog/companies.test.ts` | `relation "companies" does not exist` |
| 2.4 | `test/catalog/users.test.ts` | `relation "users" does not exist`: se esperaban `users_role_check`, `users_role_company_check`, `users_company_id_fkey` y `users_email_key` |
| 3.1 | `test/demo-seed.test.ts` | `Cannot find module '../src/seed/demo-seed.js'`: no existía `seedDemoData` |

## Workflow follow-up

- El desarrollador verifica que `.env.example` incluya `DATABASE_URL` (el agente no lee archivos `.env*`).
- Actualizar `docs/decisions.md` si la implementación cambia alguna decisión, y `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
