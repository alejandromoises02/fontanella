# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Regla de dominio y configuración

Commit propuesto: `feat(api): make booking max duration configurable`

- [x] 1.1 Escribir los tests unitarios de `validateBookingSchedule` (30 minutos y 8 horas válidas sin máximo, 08:00 a 20:00 válida sin máximo, 4 h 30 rechazada y 4 h válida con 240, fin anterior al inicio y distinto día rechazados, bloqueo de 12 horas sigue válido) y de `readConfig` (`BOOKING_MAX_DURATION_MINUTES` ausente, `0`, `240` y `45` inválido con mensaje que la menciona), y registrar el RED
- [x] 1.2 Implementar la variable en `envSchema`, `bookingRules` en `Config`, el máximo opcional en `validateBookingSchedule` con su mensaje, y `maxDurationMinutes` en `createBooking` y `buildApp` (design, decisiones 1 y 2); actualizar los tests existentes que asumían 8 horas fijas explicando el motivo; verificar GREEN
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Consulta de las reglas

Commit propuesto: `feat(api): add booking rules endpoint`

- [x] 2.1 Escribir los tests HTTP de `GET /api/v1/booking-rules` (sin máximo `null`, con máximo `240`, sin sesión `401`), el de `POST /bookings` con máximo `240` y una reserva de más de 4 horas (`422 INVALID_DURATION`) y la expectativa de la ruta como `authenticated` en el test de niveles de acceso, y registrar el RED
- [x] 2.2 Implementar `bookingRulesResponseSchema` en `packages/shared` y la ruta (design, decisión 3); verificar GREEN y que la ruta aparece en `/api/docs`
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Formulario de reserva

Commit propuesto: `feat(web): limit booking ends with the configured max`

- [ ] 3.1 Escribir los unitarios de `endOptions` (sin máximo llega a 20:00 desde las 08:00, con 240 corta en las 12:00, sigue cortando en el primer bloque no libre) y los tests del formulario (día completo sin máximo, máximo de 240) con MSW sobre `/booking-rules`, y registrar el RED
- [ ] 3.2 Implementar `useBookingRules`, el máximo en `endOptions` y el formulario, y el nuevo texto de `INVALID_DURATION` (design, decisión 4); verificar GREEN, `pnpm e2e` en verde y, con Playwright contra la base local, una reserva de 08:00 a 20:00 (eliminarla al terminar)
- [ ] 3.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/domain/booking-rules.test.ts`, `test/bookings/application/create-booking.test.ts`, `test/config.test.ts` (12 tests) | Sin máximo, 08:00 a 16:30 y 08:00 a 20:00 se rechazaban con `INVALID_DURATION` (el valor por defecto era 8 horas); `maxDurationMinutes: null` no se aceptaba; `readConfig` no devolvía `bookingRules` ni validaba `BOOKING_MAX_DURATION_MINUTES`. **Pasaron desde el inicio:** "igual al máximo" y "más largo que el máximo" con 240 minutos, porque la regla ya aceptaba un máximo explícito (lo usaban los bloqueos) |
| 2.1 | `test/http/booking-rules.test.ts` (3 tests), `test/http/access-control.test.ts` (niveles) | `404` en `GET /api/v1/booking-rules` y nivel de acceso ausente: la ruta no existía. **Pasaron desde el inicio:** los dos casos nuevos de `POST /bookings` (día completo sin máximo `201`, más de 4 horas con 240 `422 INVALID_DURATION`), cubiertos por el grupo 1; quedan como tests de punta a punta de la configuración |

## Notas de implementación

- **Tests modificados por el cambio de spec:** "rejects more than 8 hours" pasó a "accepts more than 8 hours without a maximum" (el spec `booking-rules` ahora lo permite); el test "validates against the injected clock" arma `createBooking` a mano y ahora pasa `maxDurationMinutes: null`, porque la dependencia es obligatoria para que ningún llamador quede limitado por accidente.
- El mensaje técnico de `INVALID_DURATION` expresa el máximo en horas cuando es múltiplo de 60 ("12 hours" en los bloqueos) y en minutos en otro caso.
- La ruta vive en su propio plugin (`booking-rules.routes.ts`) en lugar de sumarse a `booking.routes.ts`; aparece en `/api/docs` con su descripción.

## Workflow follow-up

- El desarrollador agrega `BOOKING_MAX_DURATION_MINUTES=0` a `.env.example` (el agente no edita archivos `.env*`).
- Actualizar D11 en `docs/decisions.md`: la duración máxima es configurable y está desactivada por defecto, a decisión del cliente, y el mensaje de `INVALID_DURATION`.
- Documentar la variable en el README.
- Archivar el change después de la revisión del desarrollador.
