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

- [x] 2.1 Escribir los tests de `service-health` (base disponible y no disponible), de `readConfig` (valores por defecto, `DATABASE_URL` obligatoria, `PORT` inválido) y de redacción de logs (`api-protection`, requisito "Logs sin credenciales") y registrar el RED
- [x] 2.2 Implementar `modules/health`, `readConfig`, la configuración de Pino con redacción y `server.ts` con cierre ordenado; agregar los scripts `dev` en `apps/api` y `dev:api` en la raíz (design, decisiones 9 a 11); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm dev:api` contra la base local: `curl http://127.0.0.1:3000/api/v1/health` responde `200`, y con la base detenida (`pnpm db:down`) responde `503`; volver a levantarla con `pnpm db:up`
- [x] 2.3.1 Manejar el evento `error` del pool de `pg` en `createDatabase` (design, decisión 13) y verificarlo con `test/database-pool.test.ts`, que termina una conexión inactiva y comprueba que el error se reporta y la conexión se recupera
- [x] 2.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Headers de seguridad, rate limit y documentación

Commit propuesto: `feat(api): add security headers, rate limiting and openapi docs`

- [x] 3.1 Escribir los tests de "Headers de seguridad" y "Límite de solicitudes por cliente" (`api-protection`, con un límite pequeño inyectado) y de `api-documentation` (especificación con `/api/v1/health` y sus respuestas, página HTML en `/api/docs`) y registrar el RED
- [x] 3.2 Instalar `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/swagger` y `@fastify/swagger-ui` en versiones verificadas en npm
- [x] 3.3 Implementar `shared/http/security.ts` y `shared/http/docs.ts`, con el rate limit traducido al formato único por el manejador central (design, decisión 8); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.4 Verificar en el navegador que `http://127.0.0.1:3000/api/docs` carga la interfaz sin errores de CSP en la consola
- [x] 3.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.2 | `test/http/errors.test.ts` (9 tests) | `Cannot find module '../../src/app.js'`: no existía `buildApp` |
| 2.1 | `test/http/health.test.ts` | `expected 404 to be 200`: no existía la ruta de health |
| 2.1 | `test/config.test.ts`, `test/http/logging.test.ts` | `Cannot find module`: no existían `readConfig` ni `createLoggerOptions` |
| 2.3 | Verificación manual con `pnpm db:down` | El servidor se detuvo con `Unhandled 'error' event` (`terminating connection due to administrator command`): `pg.Pool` emite `error` en las conexiones inactivas y nadie lo escuchaba. El test de health con un puerto cerrado no lo detectaba porque nunca había una conexión abierta |
| 2.3.1 | `test/database-pool.test.ts` | Reproduce el caso anterior: `Unhandled Errors: terminating connection due to administrator command` |
| 3.4 | Verificación en el navegador | Consola: `Applying inline style violates the following Content Security Policy directive 'style-src 'self' https:'` desde `swagger-ui-bundle.js` |
| 3.4 | `test/http/docs.test.ts` ("allows inline styles only on the documentation page") | Sin `'unsafe-inline'` en la CSP de `/api/docs`. Después del arreglo falló de nuevo por dos motivos: el test usaba `/api/docs/json` (otra ruta de la documentación) como ejemplo de ruta de la API, y se corrigió el test; y la CSP por defecto de helmet ya permitía estilos inline en la API, y se corrigió el código con `style-src 'self'` |
| 3.1 | `test/http/security.test.ts`, `test/http/docs.test.ts` (4 de 5 tests) | Sin `content-security-policy`, sin `429` al superar el límite y `404` en `/api/docs` y `/api/docs/json`. El test "dentro del límite" pasaba desde el inicio y protege contra un límite demasiado estricto |

## Notas de implementación

- `buildApp` pasó a exigir `db` al agregar health (grupo 2). En `test/http/errors.test.ts` solo se ajustó cómo se construye la app (se le pasa una conexión que no se usa); las aserciones no cambiaron.

## Workflow follow-up

- El desarrollador agrega `PORT`, `HOST` y `LOG_LEVEL` (opcionales) a `.env.example` (el agente no lee archivos `.env*`).
- Actualizar en `docs/decisions.md` D9 (paquete `@fastify/type-provider-zod`) y D17 (códigos `NOT_FOUND`, `PAYLOAD_TOO_LARGE` e `INTERNAL_ERROR`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
