# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Cancelación por el administrador

Commit propuesto: `feat(api): add admin booking cancellation use case`

- [x] 1.1 Escribir los tests unitarios de `normalizeCancellationReason` (ausente, vacío, solo espacios, recorta extremos) y de `cancelBookingAsAdmin` con un repositorio en memoria (motivo obligatorio antes de buscar, inexistente, ya cancelada, cancela una reserva iniciada, carrera perdida → motivo real), y registrar el RED
- [x] 1.2 Implementar `AdminBookingDetail`, `CancellationReasonRequiredError`, `normalizeCancellationReason`, el puerto `AdminBookingRepository` y `cancelBookingAsAdmin` (design, decisiones 1 a 3); verificar que los tests 1.1 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Consultas globales en el repositorio

Commit propuesto: `feat(api): add admin booking queries`

- [x] 2.1 Escribir los tests de integración de `findById`, `listAll` (todas las empresas y bloqueos, filtros por empresa, sala, instalación, estado, tipo y fechas, paginación, creador y quién canceló) y `cancelAsAdmin` (cancela una iniciada con motivo, no cancela una ya cancelada), y registrar el RED
- [x] 2.2 Implementar los tres métodos en `KyselyBookingRepository` (design, decisiones 1 y 4); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoints de administración de reservas

Commit propuesto: `feat(api): add admin booking endpoints`

- [ ] 3.1 Escribir los tests HTTP de `admin-bookings` (listado global, filtros combinados, tipo e instalación, parámetros inválidos, datos de cada registro, cancelación con motivo visible para el cliente, reserva iniciada, inexistente, ya cancelada, sin motivo, motivo largo, cliente `403`) y la expectativa de las dos rutas como `admin` en el test de niveles, y registrar el RED
- [ ] 3.2 Implementar el código `CANCELLATION_REASON_REQUIRED`, el helper de filtros compartidos, `adminListBookingsQuerySchema`, `adminBookingSchema`, `adminCancelBookingRequestSchema`, la traducción del error nuevo y las rutas `/admin/bookings` (design, decisiones 2, 4 y 5); verificar que los tests 3.1 y los de `client-bookings` pasan (GREEN)
- [ ] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local: un cliente reserva, el administrador lista, cancela con motivo, y el cliente ve la reserva cancelada por `admin` con ese motivo; eliminar la reserva de prueba al terminar
- [ ] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/application/cancel-booking-as-admin.test.ts` (5 tests), `test/bookings/domain/cancellation-reason.test.ts` | `Cannot find module` para `cancel-booking-as-admin.js` y `normalizeCancellationReason is not a function`. **Falso positivo:** los 3 tests de "motivo requerido" pasaban porque `CancellationReasonRequiredError` aún no existía, el import valía `undefined` y `toThrow(undefined)` acepta cualquier error. Tras implementar validan la clase correcta |
| 2.1 | `test/bookings/infrastructure/admin-booking-queries.test.ts` (11 tests) | `repository.listAll` / `findById` / `cancelAsAdmin is not a function`: el adaptador no implementaba `AdminBookingRepository` |

## Workflow follow-up

- Actualizar en `docs/decisions.md` D12 (motivo de 1 a 500 caracteres recortado; `CANCELLATION_REASON_REQUIRED` ante motivo ausente o vacío) y D17 (filtros del listado del administrador).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
