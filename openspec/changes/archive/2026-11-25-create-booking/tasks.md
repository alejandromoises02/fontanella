# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Caso de uso de creación

Commit propuesto: `feat(api): add create booking use case`

- [x] 1.1 Escribir los tests unitarios de `createBooking` con un repositorio en memoria (aplica las reglas con el reloj inyectado, no crea la reserva si una regla falla, guarda empresa y creador recibidos, propaga los errores de dominio del repositorio) en `test/bookings/application/create-booking.test.ts`, y registrar el RED
- [x] 1.2 Implementar `Booking`, `RoomNotAvailableError`, `RoomNotFoundError`, el puerto `BookingRepository` y `createBooking` (design, decisiones 1 y 2); verificar que los tests 1.1 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Repositorio Kysely

Commit propuesto: `feat(api): add kysely booking repository`

- [x] 2.1 Escribir los tests de integración de `KyselyBookingRepository` (crea la reserva con `blocked_until` de la sala, solapamiento → `RoomNotAvailableError`, sala inexistente → `RoomNotFoundError`, 10 inserciones concurrentes → exactamente una) en `test/bookings/infrastructure/kysely-booking-repository.test.ts`, y registrar el RED
- [x] 2.2 Implementar el adaptador con la traducción de errores de la base (design, decisión 3); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.2.1 Agregar un test determinista de la *race condition*: una transacción sin confirmar bloquea una inserción concurrente por el mismo horario, que falla con `RoomNotAvailableError` al confirmarse la primera (design, Riesgos)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoint `POST /bookings`

Commit propuesto: `feat(api): add create booking endpoint`

- [x] 3.1 Escribir los tests HTTP de `booking-creation` (reserva exitosa, fecha sin zona horaria, empresa de la sesión, `companyId` en el body, horario fuera de bloque, reserva en el pasado, horario ocupado sin datos ajenos, sala inexistente, 10 solicitudes simultáneas, límite de creación) y de `access-control` (rutas de cliente: administrador `403`, cliente atendido; `POST /api/v1/bookings` es `client`) en `test/http/bookings.test.ts` y `test/http/access-control.test.ts`, y registrar el RED
- [x] 3.2 Implementar el nivel `client`, los códigos `ROOM_NOT_AVAILABLE` y `ROOM_NOT_FOUND`, los schemas en `packages/shared`, la ruta con la traducción de errores, el reloj y el rate limit inyectables, y el registro en `buildApp` (design, decisiones 4 a 8); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local: login como cliente, reserva válida (`201`), la misma reserva otra vez (`409`), y login como administrador intentando reservar (`403`)
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/application/create-booking.test.ts` (4 tests) | `Cannot find module '../../../src/modules/bookings/application/create-booking.js'`: no existía el caso de uso |
| 2.1 | `test/bookings/infrastructure/kysely-booking-repository.test.ts` (4 tests) | `Cannot find module '../../../src/modules/bookings/infrastructure/kysely-booking-repository.js'`: no existía el adaptador |
| 2.2.1 | "makes a competing booking wait for an uncommitted one" | Se agregó después del GREEN al detectar que los 9 rechazos no prueban concurrencia real (inserciones en serie también fallan). Pasa con el adaptador existente: la garantía es del exclusion constraint; estable en 3 corridas |
| 3.1 | `test/http/bookings.test.ts` (10 tests), `test/http/access-control.test.ts` | `POST /bookings` respondía `404` (no existía la ruta) y la app no iniciaba con una ruta de test `client` (`Route GET /test/client must declare config.access`): el nivel no existía. El test de niveles declarados se actualizó por el requisito modificado (`client` y `POST /api/v1/bookings`) |

## Verificación manual (tarea 3.3)

Con `pnpm dev:api` y la base local: cliente reserva Focus el martes 1/12 de 10:00 a 11:00 → `201`; la misma reserva otra vez → `409 ROOM_NOT_AVAILABLE`; el administrador intenta reservar → `403 FORBIDDEN`. Sin errores en el log. La reserva de prueba se eliminó de la base local al terminar. El test HTTP de 10 solicitudes simultáneas fue estable en 3 corridas.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D11 (código `ROOM_NOT_FOUND`), D17 (nivel de acceso `client`; el administrador no crea reservas) y D2 (test de concurrencia implementado a nivel de repositorio y de HTTP).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
