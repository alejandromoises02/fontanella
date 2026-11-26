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

- [x] 3.1 Escribir los unitarios de `endOptions` (sin máximo llega a 20:00 desde las 08:00, con 240 corta en las 12:00, sigue cortando en el primer bloque no libre) y los tests del formulario (día completo sin máximo, máximo de 240) con MSW sobre `/booking-rules`, y registrar el RED
- [x] 3.2 Implementar `useBookingRules`, el máximo en `endOptions` y el formulario, y el nuevo texto de `INVALID_DURATION` (design, decisión 4); verificar GREEN, `pnpm e2e` en verde y, con Playwright contra la base local, una reserva de 08:00 a 20:00 (eliminarla al terminar)
- [x] 3.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## 4. Tramos en la grilla

Commit propuesto: `feat(web): show bookings as blocks with their times`

- [x] 4.1 Escribir los unitarios de `buildSegments` (libres separados, dos reservas propias consecutivas en dos segmentos, ocupados y bloqueados agrupados por estado, pasados agrupados, `own` sin reserva conocida agrupados) y los tests de la grilla de "Tramos de la grilla" (dos reservas propias, ocupado de 09:00 a 10:30, reservas propias no disponibles), y registrar el RED
- [x] 4.2 Implementar `useOwnBookings`, `buildSegments`, la grilla con filas explícitas, la invalidación de `['own-bookings']` al reservar, y conservar la línea "Ahora", la entrada única y el destello de confirmación (design, decisión 5); verificar GREEN y, con Playwright contra la base local, reservas de 08:00 a 10:00 y de 10:00 a 12:00 vistas como dos tramos (eliminarlas al terminar)
- [x] 4.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/domain/booking-rules.test.ts`, `test/bookings/application/create-booking.test.ts`, `test/config.test.ts` (12 tests) | Sin máximo, 08:00 a 16:30 y 08:00 a 20:00 se rechazaban con `INVALID_DURATION` (el valor por defecto era 8 horas); `maxDurationMinutes: null` no se aceptaba; `readConfig` no devolvía `bookingRules` ni validaba `BOOKING_MAX_DURATION_MINUTES`. **Pasaron desde el inicio:** "igual al máximo" y "más largo que el máximo" con 240 minutos, porque la regla ya aceptaba un máximo explícito (lo usaban los bloqueos) |
| 2.1 | `test/http/booking-rules.test.ts` (3 tests), `test/http/access-control.test.ts` (niveles) | `404` en `GET /api/v1/booking-rules` y nivel de acceso ausente: la ruta no existía. **Pasaron desde el inicio:** los dos casos nuevos de `POST /bookings` (día completo sin máximo `201`, más de 4 horas con 240 `422 INVALID_DURATION`), cubiertos por el grupo 1; quedan como tests de punta a punta de la configuración |
| 3.1 | `test/booking/end-options.test.ts`, `test/booking/booking-form.test.tsx`, `test/errors/get-error-message.test.ts` (5 tests) | `endOptions` cortaba en 16 bloques (8 horas): sin máximo devolvía 16 opciones con la última a las 16:00 y con 240 no cortaba en las 12:00; el formulario no consultaba `/booking-rules`; el mensaje de `INVALID_DURATION` mencionaba las 8 horas. Los tests existentes de `endOptions` se adaptaron a la firma nueva (tercer argumento `null`) |
| 4.1 | `test/booking/segments.test.ts` (5 tests), `test/booking/book-page.test.tsx` (3 tests) | `Failed to resolve import "../../src/booking/segments"` y `Unable to find an element with the text: 08:00 a 10:00` / `09:00 a 10:30` / `10:00 a 11:00`: la grilla pintaba cada bloque por separado, sin horario |

## Notas de implementación

- **Tests modificados por el cambio de spec:** "rejects more than 8 hours" pasó a "accepts more than 8 hours without a maximum" (el spec `booking-rules` ahora lo permite); el test "validates against the injected clock" arma `createBooking` a mano y ahora pasa `maxDurationMinutes: null`, porque la dependencia es obligatoria para que ningún llamador quede limitado por accidente.
- El mensaje técnico de `INVALID_DURATION` expresa el máximo en horas cuando es múltiplo de 60 ("12 hours" en los bloqueos) y en minutos en otro caso.
- La ruta vive en su propio plugin (`booking-rules.routes.ts`) en lugar de sumarse a `booking.routes.ts`; aparece en `/api/docs` con su descripción.
- MSW arranca con un handler por defecto de `/booking-rules` sin máximo. El test "stops at 8 hours" de `endOptions` se reemplazó por "reaches the end of the day without a maximum" y "stops at the configured maximum" (cambio de spec).
- Verificado con Playwright contra la base local (lunes 30): en Focus desde las 08:00 el formulario ofrece 24 fines, de 08:30 a 20:00; la reserva de 08:00 a 20:00 se creó ("Focus, de 08:00 a 20:00") y se canceló al terminar (`200`). `pnpm e2e` en verde.
- **Parpadeo reportado por el desarrollador al probar:** al hacer una segunda reserva, la reserva anterior desaparecía un instante. Causa: el destello de confirmación (`data-confirmed`) reemplazaba la animación de entrada de la celda; al pasar la marca a las celdas nuevas, la anterior la perdía y el navegador reiniciaba la entrada desde opacidad 0. Solución: la entrada corre una sola vez por grilla (`data-intro` en el contenedor, que se quita al terminar la animación de la última celda; la grilla se remonta por instalación y fecha) y el destello pasa a un `::after` superpuesto. Medido con Playwright: la opacidad mínima de la reserva anterior durante la segunda reserva pasó de 0 a 1. Defecto heredado del change 16, corregido acá porque se detectó al probar este change.
- **Tramos, pedido del desarrollador al probar:** con una reserva de 08:00 a 10:00 y otra de 10:00 a 12:00 se veía un único rango azul sin horarios. La grilla pasó a ubicar cada tramo con `grid-row: inicio / span bloques`; las reservas propias salen de `GET /bookings` de la fecha y el resto se agrupa por estado. Verificado con Playwright contra la base local (miércoles 2): dos tramos "Tu reserva" con "08:00 a 10:00" y "10:00 a 12:00"; reservas canceladas al terminar. El parpadeo sigue corregido (opacidad mínima 1).

## Workflow follow-up

- El desarrollador agrega `BOOKING_MAX_DURATION_MINUTES=0` a `.env.example` (el agente no edita archivos `.env*`).
- Actualizar D11 en `docs/decisions.md`: la duración máxima es configurable y está desactivada por defecto, a decisión del cliente, y el mensaje de `INVALID_DURATION`.
- Documentar la variable en el README.
- Archivar el change después de la revisión del desarrollador.
