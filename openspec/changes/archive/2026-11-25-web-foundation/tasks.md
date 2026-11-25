# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Estructura de la aplicación web

Commit propuesto: `chore(web): scaffold web app`

- [x] 1.1 Crear `apps/web` con Vite, React y TypeScript, `@fontanella/shared` como dependencia, `MantineProvider` con el tema por defecto y una página mínima; configurar el proxy de `/api` hacia `http://127.0.0.1:3000` y `tsconfig.json` (design, decisiones 1 y 8); verificar que `pnpm dev:web` sirve la página y que `curl` a `/api/v1/health` por el puerto de Vite responde `200` con `pnpm dev:api` levantado
- [x] 1.2 Configurar Vitest con jsdom, React Testing Library y MSW, con un test de humo que renderiza la página mínima; agregar las reglas de navegador y de React hooks en `eslint.config.js` y los scripts `dev:web` y `build:web` en la raíz (design, decisiones 7 y 8); verificar que `pnpm build:web` genera `apps/web/dist` y que el test de humo pasa
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Cliente de la API y mensajes de error

Commit propuesto: `feat(web): add api client and error messages`

- [x] 2.1 Escribir los tests de `apiRequest` con MSW (respuesta válida parseada con su schema, `204` sin cuerpo, error con formato de la API → `ApiError` con `code` y `requestId`, `502` HTML → `ApiError` con código `null`, fallo de red → `NetworkError`, envío de la cookie con `same-origin`) y de `getErrorMessage` y `notifyError` (escenarios de `web-error-messages`: `ROOM_NOT_AVAILABLE`, `OUTSIDE_BUSINESS_HOURS`, código desconocido, sin formato, sin conexión, referencia `requestId` en la notificación), y registrar el RED
- [x] 2.2 Implementar `apiRequest`, `ApiError`, `NetworkError`, `errorMessages` como `Record<ErrorCode, string>` con los textos de D11 y los nuevos en español neutro, `getErrorMessage` y `notifyError` (design, decisiones 2 y 3); verificar que los tests 2.1 pasan (GREEN) y que borrar un mensaje del mapa hace fallar `pnpm typecheck`
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Login de demostración y rutas protegidas

Commit propuesto: `feat(web): add demo login and protected routes`

- [x] 3.1 Escribir los tests con `renderApp` y MSW de los requisitos de `web-session` sobre el selector, el login, la sesión restaurada, las rutas protegidas, las rutas por rol, la página de no encontrado y la sesión vencida durante el uso (`UNAUTHENTICATED` y `COMPANY_INACTIVE`), y registrar el RED
- [x] 3.2 Implementar el `queryClient` con los `onError` globales y la política de reintentos, `useSession`, `useLogin`, `RequireSession`, `RequireRole`, `homePathFor`, `LoginPage`, el router con las páginas provisionales y `NotFoundPage` (design, decisiones 4 y 5); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 4. Cierre de sesión

Commit propuesto: `feat(web): add logout action`

- [x] 4.1 Escribir los tests de `useLogout` con `renderApp` y MSW (escenarios de "Cierre de sesión" de `web-session`: `204` lleva al login y una ruta protegida posterior redirige al login; error de red también lleva al login; la sesión queda en `null` y la caché sin otras consultas), y registrar el RED
- [x] 4.2 Implementar `useLogout` reutilizando `endSession`, sin componentes de interfaz (design, decisión 4); verificar que los tests 4.1 y los del grupo 3 pasan (GREEN)
- [x] 4.3 Verificar en el navegador con `pnpm dev:api` y `pnpm dev:web` contra la base local: login como cliente, recarga sin perder la sesión, `/admin` redirige a `/`; login como administrador y acceso a `/admin/companies` y `/admin/metrics`
- [x] 4.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 2.1 | `test/api/api-request.test.ts` (7 tests), `test/errors/get-error-message.test.ts` (6 tests), `test/errors/notify-error.test.tsx` (2 tests) | `Failed to resolve import "../../src/api/api-request"`: no existían el cliente ni los mensajes. Se agregó un caso no listado en la tarea: una respuesta `200` que no cumple el schema también produce `ApiError` sin código |
| 3.1 | `test/api/query-client.test.ts` (2 tests), `test/login/login-page.test.tsx` (5 tests), `test/session/routes.test.tsx` (7 tests), `test/session/session-expiry.test.tsx` (2 tests) | `Failed to resolve import "../src/api/query-client"`: no existían el `queryClient`, la sesión, las guardas, el login ni el router |
| 4.1 | `test/session/logout.test.tsx` (2 tests) | `TypeError: useLogout is not a function`: el hook no existía |

## Notas de implementación

- MSW 3 renombró la opción `onUnhandledRequest` a `onUnhandledFrame`. Con el nombre anterior la opción se ignoraba y una solicitud sin handler no hacía fallar el test; lo detectó `pnpm typecheck` en la tarea 2.3.
- El test de humo del grupo 1 (`test/app.test.tsx`) se eliminó: verificaba un título provisional que la aplicación ya no muestra, y los tests de rutas cubren el arranque con los mismos providers.
- `RequireSession` muestra un mensaje con "Reintentar" si `/auth/me` falla con un error distinto de `401` (por ejemplo, la API caída). Los specs no lo piden; es el mínimo para no dejar la pantalla en blanco.
- Las guardas reaccionan a la sesión en caché: el login y el `401` solo actualizan `['session']`, y la redirección la hace la guarda, sin llamar a `navigate`.
- Los tests de `useLogout` montan la aplicación con `renderApp` y ejecutan el hook con `renderHook` sobre el mismo `queryClient`: no hay botón de cierre de sesión hasta que exista el diseño.
- Tarea 4.3, verificación previa por HTTP a través del proxy de Vite contra la API local: `demo-users` devuelve 5 usuarios (1 administrador), login de cliente `200`, `/auth/me` con su empresa, logout `204`, `/auth/me` posterior `401`, y las rutas de la SPA responden `200`. Verificado luego en el navegador por el desarrollador: login de cliente, recarga sin perder la sesión, `/admin` redirige a `/`; login de administrador, `/admin/companies` y `/admin/metrics`, y `/my-bookings` redirige a `/admin`.

## Workflow follow-up

- Incluir la estructura por rol, la navegación y el botón "Cerrar sesión" (que usa `useLogout`) en el primer change de interfaz después del diseño.
- Revisar ejemplos y plantillas de diseño con el desarrollador para decidir la dirección visual antes del change 16.
- Archivar el change después de la revisión del desarrollador.
