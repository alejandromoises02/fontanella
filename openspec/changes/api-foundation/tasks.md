# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Aplicación Fastify con formato único de error

Commit propuesto: `feat(api): add fastify app with unified error responses`

- [x] 1.1 Crear `packages/shared` (`package.json` ESM con `exports` a `src/index.ts`, `tsconfig.json`, script `typecheck`) e instalar `zod`; instalar en `apps/api` `fastify`, `@fastify/type-provider-zod`, `zod` y `@fontanella/shared` como dependencia de workspace, en versiones verificadas en npm (design, decisiones 2 y 3); verificar con `pnpm install` y `pnpm typecheck`
- [x] 1.2 Escribir los tests de `api-errors` con `app.inject()` y rutas de test (formato único, identificador de request, validación, campo desconocido, JSON mal formado, ruta inexistente, body de más de 100 KB, error interno con log) en `test/http/errors.test.ts` y registrar el RED
- [x] 1.3 Implementar `ERROR_CODES` y `errorResponseSchema` en `packages/shared`, y `buildApp`, `genReqId`, `bodyLimit`, el manejador de errores y el de rutas inexistentes en `apps/api` (design, decisiones 4 a 7 y 12); verificar que los tests 1.2 pasan (GREEN)
- [x] 1.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Health, configuración y servidor

Commit propuesto: `feat(api): add health endpoint and server entrypoint`

- [ ] 2.1 Escribir los tests de `service-health` (base disponible y no disponible), de `readConfig` (valores por defecto, `DATABASE_URL` obligatoria, `PORT` inválido) y de redacción de logs (`api-protection`, requisito "Logs sin credenciales") y registrar el RED
- [ ] 2.2 Implementar `modules/health`, `readConfig`, la configuración de Pino con redacción y `server.ts` con cierre ordenado; agregar los scripts `dev` en `apps/api` y `dev:api` en la raíz (design, decisiones 9 a 11); verificar que los tests 2.1 pasan (GREEN)
- [ ] 2.3 Verificar `pnpm dev:api` contra la base local: `curl http://127.0.0.1:3000/api/v1/health` responde `200`, y con la base detenida (`pnpm db:down`) responde `503`; volver a levantarla con `pnpm db:up`
- [ ] 2.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Headers de seguridad, rate limit y documentación

Commit propuesto: `feat(api): add security headers, rate limiting and openapi docs`

- [ ] 3.1 Escribir los tests de "Headers de seguridad" y "Límite de solicitudes por cliente" (`api-protection`, con un límite pequeño inyectado) y de `api-documentation` (especificación con `/api/v1/health` y sus respuestas, página HTML en `/api/docs`) y registrar el RED
- [ ] 3.2 Instalar `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/swagger` y `@fastify/swagger-ui` en versiones verificadas en npm
- [ ] 3.3 Implementar `shared/http/security.ts` y `shared/http/docs.ts`, con el `errorResponseBuilder` del rate limit en el formato único (design, decisión 8); verificar que los tests 3.1 pasan (GREEN)
- [ ] 3.4 Verificar en el navegador que `http://127.0.0.1:3000/api/docs` carga la interfaz sin errores de CSP en la consola
- [ ] 3.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.2 | `test/http/errors.test.ts` (9 tests) | `Cannot find module '../../src/app.js'`: no existía `buildApp` |

## Workflow follow-up

- El desarrollador agrega `PORT`, `HOST` y `LOG_LEVEL` (opcionales) a `.env.example` (el agente no lee archivos `.env*`).
- Actualizar en `docs/decisions.md` D9 (paquete `@fastify/type-provider-zod`) y D17 (códigos `NOT_FOUND`, `PAYLOAD_TOO_LARGE` e `INTERNAL_ERROR`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
