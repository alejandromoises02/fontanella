# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Página "Mis reservas"

Commit propuesto: `feat(web): list own bookings`

- [x] 1.1 Escribir los tests con MSW de "Reservas próximas" (fecha, horario, sala e instalación; vacío con enlace a `/`), "Reservas canceladas" (por la empresa y por la administración con motivo) y "Paginación" (segunda página con `page=2`), y registrar el RED
- [x] 1.2 Implementar `useMyBookings`, `MyBookingsPage` con vista y página en la URL y la ruta `/my-bookings` (design, decisión 1); verificar GREEN
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Cancelación

Commit propuesto: `feat(web): cancel own bookings`

- [x] 2.1 Escribir los tests de "Cancelación con confirmación" (cancelar con `200`, notificación y reserva fuera de "Próximas"; "Volver" sin solicitud; reserva ya empezada sin acción con `vi.setSystemTime`), "Cancelación rechazada" (`409 BOOKING_ALREADY_CANCELLED` con mensaje y nueva consulta) y "Detalle de una reserva propia desde la grilla" (cancelar desde el tramo y ver los bloques libres; tramo sin reserva conocida no elegible), y los unitarios de `buildSegments` con `bookingId`; registrar el RED
- [x] 2.2 Implementar `useCancelBooking`, `CancelBookingDialog`, `BookingDetailDialog`, `bookingId` en `buildSegments` y los tramos propios como botones (design, decisiones 2 y 3); verificar GREEN
- [x] 2.3 Escribir el E2E: reservar desde la grilla, cancelar desde "Mis reservas", ver "Reserva cancelada" y comprobar en la grilla que el bloque vuelve a estar libre; verificar `pnpm e2e` en verde
- [x] 2.4 Verificar con Playwright contra la base local la cancelación desde "Mis reservas" y desde la grilla, con capturas
- [x] 2.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## 3. Orden del listado en la API

Commit propuesto: `feat(api): order own bookings list`

- [x] 3.1 Escribir los tests HTTP de `GET /api/v1/bookings` con `order=desc` (del 3 al 1 de diciembre), sin `order` (ascendente, sin cambios) y con `order=random` (`400 VALIDATION_ERROR`), y registrar el RED
- [x] 3.2 Implementar `order` en `listBookingsQuerySchema` y en `listForCompany` (design, decisión 1b); verificar GREEN y que `order` aparece en `/api/docs`
- [x] 3.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 4. Historial y canceladas recientes primero

Commit propuesto: `feat(web): add booking history`

- [x] 4.1 Escribir los tests de "Historial" (consulta con `to=<ayer>` y `order=desc`, sin "Cancelar reserva", vacío con su mensaje) y de "Más recientes primero" en "Canceladas", y registrar el RED
- [x] 4.2 Implementar la vista "Historial" y `order=desc` en "Canceladas" (design, decisión 1); verificar GREEN y, con Playwright contra la base local, las tres vistas con capturas
- [x] 4.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/my-bookings/my-bookings-page.test.tsx` (4 tests) | `Unable to find role="list" and name "Reservas"` y textos ausentes: `/my-bookings` mostraba la página provisional |
| 2.1 | `test/my-bookings/cancel-booking.test.tsx` (6 tests), `test/booking/segments.test.ts` (1 test) | No existían el botón "Cancelar reserva", el diálogo de confirmación ni los tramos propios como botones; `buildSegments` no conservaba el identificador. **Pasaron desde el inicio:** "reserva ya empezada sin acción" y "tramo sin reserva conocida no elegible", porque prueban la ausencia de una acción que todavía no existía; quedan como tests del comportamiento |
| 2.4 | `test/my-bookings/my-bookings-page.test.tsx` ("goes back to the last page with bookings…") | Detectado al verificar con Playwright: al cancelar la única reserva de la página 2, la página quedaba vacía y mostraba "No tiene reservas próximas." aunque la página 1 tenía 20. Ahora se redirige a la última página con reservas |
| 3.1 | `test/http/client-bookings.test.ts` (2 tests) | Con `order=desc` la respuesta seguía ascendente: el parámetro no existía. **Pasó desde el inicio:** `order=random` → `400`, porque el schema estricto ya rechazaba parámetros desconocidos |
| 4.1 | `test/my-bookings/my-bookings-page.test.tsx` (3 tests) | No existía la vista "Historial" (sin la opción en el selector ni su mensaje vacío) y "Canceladas" consultaba sin `order=desc` |

## Notas de implementación

- Las notificaciones de Mantine viven en un store global que sobrevivía entre tests: un test veía la notificación del anterior. `test/setup.ts` limpia las notificaciones y su cola después de cada test.
- Verificado con Playwright contra la base local (viernes 4): cancelación de Studio de 10:00 a 11:00 desde "Mis reservas" (en la página 2, con "Studio vuelve a estar disponible de 10:00 a 11:00.") y de Boardroom de 14:00 a 15:30 desde el detalle de su tramo en la grilla, con los bloques de 14:00, 14:30 y 15:00 libres después; la API confirma ambas como canceladas por la empresa y la vista "Canceladas" las muestra.
- `order` se agregó solo al schema del listado de clientes y no a `listQueryFields`, que comparte el listado del administrador: así ese endpoint sigue rechazando `order` en lugar de aceptarlo e ignorarlo. En el repositorio es opcional, con `asc` por defecto.
- Verificado con Playwright contra la base local (hoy 26 de noviembre): "Historial" empieza por el martes 24 de noviembre, de la última hora del día hacia atrás, sin la acción de cancelar; "Canceladas" empieza por las del 4 y el 3 de diciembre.

## Workflow follow-up

- Archivar el change después de su revisión.
