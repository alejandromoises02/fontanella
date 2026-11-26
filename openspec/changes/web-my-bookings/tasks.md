# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Página "Mis reservas"

Commit propuesto: `feat(web): list own bookings`

- [x] 1.1 Escribir los tests con MSW de "Reservas próximas" (fecha, horario, sala e instalación; vacío con enlace a `/`), "Reservas canceladas" (por la empresa y por la administración con motivo) y "Paginación" (segunda página con `page=2`), y registrar el RED
- [x] 1.2 Implementar `useMyBookings`, `MyBookingsPage` con vista y página en la URL y la ruta `/my-bookings` (design, decisión 1); verificar GREEN
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Cancelación

Commit propuesto: `feat(web): cancel own bookings`

- [ ] 2.1 Escribir los tests de "Cancelación con confirmación" (cancelar con `200`, notificación y reserva fuera de "Próximas"; "Volver" sin solicitud; reserva ya empezada sin acción con `vi.setSystemTime`), "Cancelación rechazada" (`409 BOOKING_ALREADY_CANCELLED` con mensaje y nueva consulta) y "Detalle de una reserva propia desde la grilla" (cancelar desde el tramo y ver los bloques libres; tramo sin reserva conocida no elegible), y los unitarios de `buildSegments` con `bookingId`; registrar el RED
- [ ] 2.2 Implementar `useCancelBooking`, `CancelBookingDialog`, `BookingDetailDialog`, `bookingId` en `buildSegments` y los tramos propios como botones (design, decisiones 2 y 3); verificar GREEN
- [ ] 2.3 Escribir el E2E: reservar desde la grilla, cancelar desde "Mis reservas", ver "Reserva cancelada" y comprobar en la grilla que el bloque vuelve a estar libre; verificar `pnpm e2e` en verde
- [ ] 2.4 Verificar con Playwright contra la base local la cancelación desde "Mis reservas" y desde la grilla, con capturas
- [ ] 2.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/my-bookings/my-bookings-page.test.tsx` (4 tests) | `Unable to find role="list" and name "Reservas"` y textos ausentes: `/my-bookings` mostraba la página provisional |

## Workflow follow-up

- Documentar en el README el historial de reservas pasadas como mejora.
- Archivar el change después de su revisión.
