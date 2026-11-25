# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Regla y caso de uso de cancelación

Commit propuesto: `feat(api): add client booking cancellation use case`

- [x] 1.1 Escribir los tests unitarios de `assertCancellable` (ya cancelada, ya iniciada, inicio igual a ahora, cancelable) y de `cancelBooking` con un repositorio en memoria (reserva inexistente o de otra empresa → no encontrada, cancelación exitosa, actualización sin filas por carrera → motivo real), y registrar el RED
- [x] 1.2 Implementar `BookingDetail`, los errores `BookingNotFoundError`, `BookingAlreadyCancelledError` y `BookingAlreadyStartedError`, `assertCancellable`, el puerto `CompanyBookingRepository` y `cancelBooking` (design, decisiones 1 a 3); verificar que los tests 1.1 y los existentes del módulo pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Consultas y cancelación en el repositorio

Commit propuesto: `feat(api): add company scoped booking queries`

- [x] 2.1 Escribir los tests de integración de `findForCompany`, `listForCompany` (solo la empresa, sin bloqueos, orden, filtros, paginación y total) y `cancelForCompany` (cancela, no cancela de otra empresa, no cancela iniciada, dos cancelaciones simultáneas → una), incluyendo `cancelledBy` `admin` y `company`, y registrar el RED
- [x] 2.2 Implementar los tres métodos en `KyselyBookingRepository` (design, decisiones 1, 3, 4 y 5); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoints de reservas del cliente

Commit propuesto: `feat(api): add client booking endpoints`

- [x] 3.1 Escribir los tests HTTP de `client-bookings` (listado aislado, filtros, paginación, parámetros inválidos, detalle propio y ajeno, cancelada por la administración, cancelación exitosa y sala liberada, cancelar ajena, ya cancelada, ya iniciada, doble cancelación simultánea, administrador `403`) y la expectativa de las tres rutas como `client` en el test de niveles, y registrar el RED
- [x] 3.2 Implementar los códigos en `packages/shared`, `bookingDetailSchema`, `bookingListSchema` y `listBookingsQuerySchema`, la traducción de los errores nuevos y las tres rutas (design, decisiones 5 a 7); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local: reservar, listar, ver el detalle, cancelar, volver a cancelar (`409`) y reservar de nuevo el mismo horario (`201`); eliminar las reservas de prueba al terminar
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/domain/cancellation.test.ts`, `test/bookings/application/cancel-booking.test.ts` (9 tests) | `Cannot find module` para `cancellation.js` y `cancel-booking.js`: no existían |
| 2.1 | `test/bookings/infrastructure/company-booking-queries.test.ts` (8 tests) | `repository.findForCompany` / `listForCompany` / `cancelForCompany is not a function`: el adaptador no implementaba el puerto nuevo |
| 3.1 | `test/http/client-bookings.test.ts` (18 tests), `test/http/access-control.test.ts` | `404`: no existían `GET /bookings`, `GET /bookings/:id` ni `POST /bookings/:id/cancel`; el test de niveles no encontraba las rutas |

## Notas de implementación

- El puerto se separó en `BookingRepository` (`create`) y `CompanyBookingRepository` (consultas y cancelación por empresa) en lugar de ampliar el existente: así el commit del grupo 1 compila antes de que el adaptador implemente los métodos nuevos, y cada caso de uso depende solo de lo que usa. Se actualizó el design (decisión 1).

## Verificación manual (tarea 3.3)

Con `pnpm dev:api` y la base local, como Ana (Atlas): reserva Focus el 1/12 de 10:00 a 11:00 (`201`); el listado del día tiene `total` 1; el detalle incluye la instalación Downtown (`200`); la cancelación responde `200` con `cancelledBy` `company`; cancelar otra vez responde `409 BOOKING_ALREADY_CANCELLED`; reservar de nuevo el mismo horario responde `201`. Sin errores en el log. Las dos reservas de prueba se eliminaron de la base local.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D11 (cancelación atómica con actualización condicional; inicio igual a ahora cuenta como iniciada) y D17 (paginación y rango máximo de 366 días del listado; `cancelledBy` `company` o `admin`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
