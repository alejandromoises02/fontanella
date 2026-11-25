# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Bloques, duración y hora local

Commit propuesto: `feat(api): add booking slot and duration rules`

- [x] 1.1 Escribir los tests unitarios de "Horario evaluado en hora de Argentina" (conversión a hora local), "Bloques de 30 minutos" y "Duración permitida" en `test/bookings/domain/booking-rules.test.ts`, y registrar el RED
- [x] 1.2 Implementar `toLocalParts`, `BookingRuleError`, los códigos `INVALID_TIME_SLOT` e `INVALID_DURATION` en `packages/shared` y las reglas de bloques y duración en `validateBookingSchedule` (design, decisiones 1 a 5 y 7); verificar que los tests 1.1 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Horario de atención, pasado y anticipación

Commit propuesto: `feat(api): add business hours and booking window rules`

- [x] 2.1 Escribir los tests unitarios de "Horario de atención", "Sin reservas en el pasado", "Anticipación máxima" y "Varias reglas incumplidas", y registrar el RED
- [x] 2.2 Implementar los códigos `OUTSIDE_BUSINESS_HOURS`, `BOOKING_IN_PAST` y `BOOKING_TOO_FAR_AHEAD` y las reglas correspondientes en el orden de la spec (design, decisiones 5 y 6); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/domain/booking-rules.test.ts` (10 tests) | `Cannot find module '../../../src/modules/bookings/domain/booking-rule-error.js'`: no existía el dominio de reservas |
| 2.1 | `test/bookings/domain/booking-rules.test.ts` (6 de 11 tests nuevos) | Los horarios fuera de atención, en fin de semana, en el pasado y en el día 91 se aceptaban: no existían esas reglas. Los tests de aceptación y el de orden pasaban desde el inicio |

## Workflow follow-up

- Actualizar en `docs/decisions.md` D11 (orden de evaluación de las reglas, anticipación por fecha local, inicio igual al momento actual permitido).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
