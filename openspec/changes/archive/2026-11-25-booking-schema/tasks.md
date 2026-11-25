# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Tabla `bookings` con integridad y tiempo de preparación

Commit propuesto: `feat(api): add bookings table with integrity checks and buffer trigger`

- [x] 1.1 Agregar `insertBooking` y `PG_ERROR.exclusion` (`23P01`) en `test/fixtures.ts` (design, decisiones 4 y 7)
- [x] 1.2 Escribir los tests de identificación, referencias y tipo reserva/bloqueo (requisitos "Identificación y registro de reservas" y "Reserva o bloqueo") en `test/bookings/bookings.test.ts` y registrar el RED
- [x] 1.3 Escribir los tests de intervalo y período ocupado (requisito "Intervalo semiabierto válido") y registrar el RED
- [x] 1.4 Escribir los tests de `blocked_until` con tiempo de preparación `0` y `30` y del valor provisto ignorado (requisito "Tiempo de preparación aplicado por la base") y registrar el RED
- [x] 1.5 Escribir los tests de estado y cancelación (requisito "Estado y cancelación") y registrar el RED
- [x] 1.6 Crear `migrations/0002_bookings.sql` (tabla, FKs, checks, columnas generadas, trigger e índices; design, decisiones 1, 2, 4 y 5) y `BookingsTable` en `schema.ts` (decisión 6); verificar que los tests 1.2 a 1.5 pasan (GREEN)
- [x] 1.7 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` en verde y `pnpm db:migrate` contra la base local

## 2. Sin solapamientos en una sala

Commit propuesto: `feat(api): prevent overlapping bookings with an exclusion constraint`

- [x] 2.1 Escribir los tests del requisito "Sin solapamientos en una sala" (superposición, reserva sobre bloqueo, consecutivas, dentro y después del tiempo de preparación, otra sala, cancelada) en `test/bookings/overlap.test.ts`, esperando `23P01` y `bookings_no_overlap`, y registrar el RED
- [x] 2.2 Crear `migrations/0003_bookings_no_overlap.sql` con `btree_gist` y el exclusion constraint (design, decisión 3); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` en verde y `pnpm db:migrate` contra la base local

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.2–1.5 | `test/bookings/bookings.test.ts` (26 tests) | `relation "bookings" does not exist`: no existía la migración `0002` |
| 1.6 | `rejects an end before the start` | Se esperaba `bookings_period_check` y se obtuvo `22000`: la columna generada `tstzrange(inicio, fin)` falla antes de evaluar los checks cuando el fin es anterior al inicio. **Se corrigió el test**, que esperaba un error imposible; el check sigue cubriendo fin igual al inicio (rango vacío) |
| 1.6 | `rejects an unknown status` | Se esperaba `bookings_status_check` y se obtuvo `bookings_cancellation_check`: la primera versión del check también rechazaba estados desconocidos. **Se corrigió el código** |
| 2.1 | `test/bookings/overlap.test.ts` (3 de 7 tests) | Las inserciones superpuestas se aceptaban: no existía `bookings_no_overlap`. Los 4 tests de aceptación (consecutivas, después del buffer, otra sala, cancelada) pasaban desde el inicio y protegen contra un constraint demasiado amplio |

## Workflow follow-up

- Actualizar en `docs/decisions.md` (D16) el check de cancelación: la versión `(status = 'cancelled') = (cancelled_at IS NOT NULL AND cancelled_by_user_id IS NOT NULL)` acepta un registro confirmado con solo uno de los dos datos; se implementó como "cancelado ⇒ ambos datos; no cancelado ⇒ ninguno".
- Actualizar en `docs/decisions.md` (D16) la nota de implementación de `blocked_until`: se calcula con un trigger, no con una subconsulta en el `INSERT`.
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
