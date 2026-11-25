# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Login de demostración con cookie de sesión

Commit propuesto: `feat(api): add demo login with signed session cookie`

- [x] 1.1 Instalar `@fastify/jwt` y `@fastify/cookie` en `apps/api` en versiones verificadas en npm; verificar con `pnpm install` y `pnpm typecheck`
- [x] 1.2 Agregar `buildTestApp(overrides)` en `test/http/app.ts` y migrar a él los tests HTTP existentes, sin cambiar sus aserciones (design, decisión 9); verificar que la suite sigue en verde
- [x] 1.3 Escribir los tests de `readConfig` para `JWT_SECRET` (ausente, corto) y `AUTH_MODE` (por defecto `disabled`, `demo`), ajustando el test de valores por defecto al nuevo requisito, y registrar el RED
- [x] 1.4 Escribir los tests de `demo-login` (usuarios del seed, empresa dada de baja, login de un cliente con cookie, usuario inexistente, empresa dada de baja, campo adicional, límite de intentos, `AUTH_MODE` distinto de `demo` en ambas rutas) y de "Cookie de sesión segura" en `test/http/auth-login.test.ts`, y registrar el RED
- [x] 1.5 Implementar `UNAUTHENTICATED`, `COMPANY_INACTIVE` y `sessionUserSchema` en `packages/shared`; `jwtSecret` y `authMode` en `readConfig`; `AppError` en el manejador central; registro de cookie y JWT con extracción solo desde la cookie; y `demo-users` y `login` con registro condicional y rate limit propio (design, decisiones 1, 2, 4 a 8); verificar que los tests 1.3 y 1.4 pasan (GREEN)
- [x] 1.6 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Sesión actual, logout y verificación del token

Commit propuesto: `feat(api): add current session and logout endpoints`

- [x] 2.1 Escribir los tests de `session` (sesión válida, sin sesión, empresa dada de baja después del login, firma inválida, token vencido, `alg: none`, token en `Authorization`, logout, logout sin sesión) en `test/http/auth-session.test.ts` y registrar el RED
- [x] 2.2 Implementar `authenticate`, la traducción de errores `FST_JWT_*` a `401 UNAUTHENTICATED`, y las rutas `me` y `logout` (design, decisiones 3, 4 y 7); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar con `pnpm dev:api` y `curl` contra la base local con el seed: `GET /auth/demo-users`, `POST /auth/login` guardando la cookie, `GET /auth/me` con la cookie (`200`) y sin ella (`401`), y `POST /auth/logout`
- [x] 2.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.3 | `test/config.test.ts` (5 de 7 tests) | `readConfig` no devolvía `auth` ni validaba `JWT_SECRET` y `AUTH_MODE` |
| 1.4 | `test/http/auth-login.test.ts` (7 de 9 tests) | `404` en `demo-users` y `login`: no existían las rutas. Los 2 tests de login deshabilitado pasaban desde el inicio (no había rutas de auth) y protegen el registro condicional |
| 2.1 | `test/http/auth-session.test.ts` (9 tests) | `404` en `/auth/me` y `/auth/logout`: no existían las rutas |

## Notas de implementación

- `test/http/app.ts` (`buildTestApp`) centraliza la construcción de la app en los tests HTTP; los tests existentes solo cambiaron cómo construyen la app (verificado: ninguna línea de aserción cambió).
- El test de valores por defecto de `readConfig` cambió porque cambió el requisito (`JWT_SECRET` obligatorio, `auth` en la configuración).
- Sin cookie, `extractToken` devuelve vacío y `@fastify/jwt` lanza `FST_JWT_BAD_REQUEST` con estado `400`; el manejador traduce todos los errores `FST_JWT_*` y `FAST_JWT_*` a `401 UNAUTHENTICATED`, sin importar su estado original.
- **Bug del change 3 corregido:** `server.ts` no pasaba `config.rateLimit` a `buildApp`, por lo que `RATE_LIMIT_MAX` se leía pero se ignoraba (siempre 100). Se corrigió al agregar `auth` a la llamada. Verificado en la tarea 2.3: con `RATE_LIMIT_MAX=5` la respuesta trae `x-ratelimit-limit: 5`.
- Tarea 2.3: login de cliente y administrador (`200` y cookie con `HttpOnly; Secure; SameSite=Strict; Max-Age=28800`), `/auth/me` con cookie (`200`) y sin ella (`401 UNAUTHENTICATED`), logout (`204` con `Max-Age=0`) y `/auth/me` después del logout (`401`). El log no contiene el token.

## Workflow follow-up

- Antes de la tarea 2.3, el desarrollador agrega `JWT_SECRET` (aleatorio, por ejemplo con `openssl rand -base64 48`) y `AUTH_MODE=demo` a `.env`, y ambas variables con un valor de ejemplo a `.env.example` (el agente no lee archivos `.env*`).
- Actualizar en `docs/decisions.md` D17 (`AUTH_MODE` por defecto `disabled`, login con usuario inexistente → `401 UNAUTHENTICATED`, token solo desde la cookie).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
