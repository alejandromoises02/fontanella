# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Instalaciones y salas

Commit propuesto: `feat(api): add facilities endpoint`

- [x] 1.1 Escribir los tests HTTP de "Instalaciones y salas" (catálogo del seed, sin sesión) y la expectativa de `GET /api/v1/facilities` como `authenticated` en el test de niveles declarados, y registrar el RED
- [x] 1.2 Implementar `facilitiesResponseSchema` en `packages/shared`, `findFacilitiesWithRooms` y la ruta `GET /facilities` en `modules/rooms` (design, decisiones 1, 6 y 7); verificar que los tests 1.1 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Cálculo de la grilla

Commit propuesto: `feat(api): add availability grid calculation`

- [x] 2.1 Escribir los tests unitarios de `localTimeToInstant` y de `buildAvailabilityGrid` (24 bloques de 08:00 a 19:30, reserva propia, de otra empresa, bloqueo, tiempo de preparación, bloques ya iniciados, administrador sin empresa) y de `validateAvailabilityDate` (fin de semana, día pasado, día 91), y registrar el RED
- [x] 2.2 Implementar `localTimeToInstant` y `addLocalDays` en `local-time.ts` (reutilizada por `booking-rules`), `buildAvailabilityGrid`, `validateAvailabilityDate` y el código `FACILITY_NOT_FOUND` (design, decisiones 3 a 5 y 7); verificar que los tests 2.1 y los de `booking-rules` pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoint de disponibilidad

Commit propuesto: `feat(api): add daily availability endpoint`

- [x] 3.1 Escribir los tests HTTP de "Grilla del día", "Estado de cada bloque" (propia, ajena, bloqueo, cancelada), "Sin datos de otras empresas", "Fechas consultables" e "Instalación inexistente", y la expectativa de `GET /api/v1/availability` como `authenticated`, y registrar el RED
- [x] 3.2 Implementar `availabilityQuerySchema` y `availabilityResponseSchema`, `findFacility`, `findDayOccupancy` y la ruta `GET /availability` (design, decisiones 2 y 6); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local: login como cliente, una reserva propia, y la grilla del día muestra `own` para esa empresa y `occupied` para otra; eliminar la reserva de prueba al terminar
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/http/facilities.test.ts` (2 tests), `test/http/access-control.test.ts` | `404`: no existía `GET /api/v1/facilities`, y el test de niveles no encontraba la ruta |
| 2.1 | `test/bookings/domain/local-time.test.ts`, `test/rooms/availability-grid.test.ts`, `test/rooms/availability-date.test.ts` (16 tests) | `localTimeToInstant is not a function` y `Cannot find module` para `availability-grid.js` y `availability-date.js`: no existían |
| 3.1 | `test/http/availability.test.ts` (9 de 10 tests), `test/http/access-control.test.ts` | `404`: no existía `GET /api/v1/availability`. El test "does not expose data of other companies" pasaba desde el inicio porque un `404` no contiene datos; tras implementar es el que verifica el aislamiento |

## Notas de implementación

- `addDays`, privada en `booking-rules.ts`, se reemplazó por `addLocalDays` exportada desde `local-time.ts`. Los 21 tests de `booking-rules` siguen en verde sin cambios.
- `SlotStatus` y `slotStatusSchema` se definieron en `packages/shared/src/availability.ts` en el grupo 2, porque la grilla pura ya los necesita; el schema de respuesta completo llega en el grupo 3.

## Verificación manual (tarea 3.3)

Con `pnpm dev:api` y la base local: Ana (Atlas) reserva Focus el 1/12 de 10:00 a 11:00; la grilla de Downtown muestra el bloque de 10:00 como `own` para Ana y `occupied` para Bruno (Brightline), sin el identificador de la reserva en ninguna de las dos respuestas; un sábado responde `422 OUTSIDE_BUSINESS_HOURS`. Sin errores en el log. La reserva de prueba se eliminó de la base local.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D17 (estado `past`, tiempo de preparación como `occupied`, fechas consultables, `GET /facilities` implementado en el change 8) y D11 (código `FACILITY_NOT_FOUND`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
