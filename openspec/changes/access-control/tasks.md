# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Acceso declarado y sesión obligatoria por defecto

Commit propuesto: `feat(api): deny access by default with per-route access levels`

- [x] 1.1 Escribir los tests de "Nivel de acceso declarado" (todas las rutas declaradas, ruta sin nivel, niveles de las rutas existentes), "Sesión obligatoria por defecto" (ruta protegida sin sesión, sesión antes que validación, ruta pública) y "Usuario y empresa activos en cada request" (empresa dada de baja, usuario inexistente con token válido) en `test/http/access-control.test.ts`, y registrar el RED
- [x] 1.2 Implementar `config.access` tipado, el hook `onRoute` con la excepción de `/api/docs`, el hook `onRequest` con `resolveSessionUser` inyectado y `request.sessionUser` (design, decisiones 1 a 5); migrar `health` y `auth` y eliminar `authenticate.ts` (decisión 6); verificar que los tests 1.1 y los de `session` y `demo-login` existentes pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Rutas de administración

Commit propuesto: `feat(api): restrict admin routes to the admin role`

- [x] 2.1 Escribir los tests de "Rutas de administración" (cliente, administrador, sin sesión) con una ruta de test `admin`, y registrar el RED
- [x] 2.2 Implementar el código `FORBIDDEN` en `packages/shared` y la verificación de rol en el hook (design, decisión 3, paso 4); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde, y con `pnpm dev:api` que `/auth/me` responde `200` con sesión y `401` sin ella, y que `/api/docs` sigue cargando sin sesión

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/http/access-control.test.ts` (7 de 8 tests) | Las rutas no declaraban acceso, una ruta sin declarar no impedía iniciar, sin sesión se obtenía `400` en lugar de `401`, y `request.sessionUser` no existía (`500`). El test de ruta pública pasaba desde el inicio |
| 1.2 | `test/http/errors.test.ts`, `test/http/logging.test.ts` | Tras implementar, la app no iniciaba porque sus rutas de test no declaraban acceso: es el nuevo requisito. **Se corrigieron los tests** agregando `config: { access: 'public' }` a esas rutas; sus aserciones no cambiaron |
| 2.1 | `test/http/access-control.test.ts` ("forbids a client") | `expected 200 to be 403`: no había verificación de rol. Los tests de administrador y sin sesión pasaban desde el inicio (el grupo 1 ya exigía sesión) |

## Verificación manual (tarea 2.3)

Con `pnpm dev:api`: `/health` sin sesión `200`; `/auth/me` sin sesión `401` y con sesión `200`; `/api/docs` y `/api/docs/json` sin sesión `200`; ruta inexistente `404 NOT_FOUND`; sin errores en el log.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D17 (nivel de acceso por ruta con `config.access`, la app no inicia si falta; rol y empresa leídos de la base en cada request).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
