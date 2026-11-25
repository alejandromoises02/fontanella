# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Reglas y caso de uso de bloqueos

Commit propuesto: `feat(api): add room block creation use case`

- [ ] 1.1 Escribir los tests unitarios de `validateBookingSchedule` con `maxDurationMinutes` 720 (acepta 08:00 a 20:00, rechaza más de 12 h con `INVALID_DURATION`, mantiene el orden de las demás reglas) y de `createRoomBlock` con un repositorio en memoria (valida el horario antes de insertar, recorta `notes`, nota en blanco → `null`, registra al administrador como creador), y registrar el RED
- [ ] 1.2 Implementar el parámetro de duración máxima, `NewRoomBlock`, `createBlock` en el puerto `RoomBlockRepository` y `createRoomBlock` (design, decisiones 1 y 2); verificar que los tests 1.1 y los de `booking-rules` y `create-booking` pasan (GREEN)
- [ ] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Persistencia de bloqueos

Commit propuesto: `feat(api): persist room blocks`

- [ ] 2.1 Escribir los tests de integración de `createBlock` (inserta con `type` `block` y sin empresa y devuelve el detalle, sala inexistente → `RoomNotFoundError`, sobre una reserva → `RoomNotAvailableError`, una reserva sobre el bloqueo → `RoomNotAvailableError`, buffer de la sala aplicado, bloqueo cancelado libera el horario, un bloqueo y N reservas simultáneas → exactamente uno se crea), y registrar el RED
- [ ] 2.2 Implementar `createBlock` en `KyselyBookingRepository` reutilizando `toDomainError` y `findById` (design, decisiones 2 y 3); verificar que los tests 2.1 pasan (GREEN)
- [ ] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoint de bloqueos

Commit propuesto: `feat(api): add admin room block endpoint`

- [ ] 3.1 Escribir los tests HTTP de `room-blocks` (bloqueo por mantenimiento visible en `/admin/bookings?type=block`, nota en blanco, datos inválidos, sala inexistente, cliente `403`, día completo, fuera del horario, no alineado, en el pasado, bloqueo sobre reserva, reserva sobre bloqueo con la grilla en `blocked` sin motivo, bloqueo cancelado libera el horario) y la expectativa de la ruta como `admin` en el test de niveles, y registrar el RED
- [ ] 3.2 Implementar `BLOCK_TYPES` y `adminCreateBlockRequestSchema` en `packages/shared`, el enum en `adminBookingSchema.blockType` y la ruta `POST /admin/blocks` con su registro en `app.ts` (design, decisión 4); verificar que los tests 3.1 y los de `admin-bookings` pasan (GREEN)
- [ ] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local: el administrador bloquea una sala, un cliente recibe `409` al reservar ese horario y ve `blocked` en la grilla, el administrador cancela el bloqueo y el cliente reserva; eliminar los registros de prueba al terminar
- [ ] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|

## Workflow follow-up

- Actualizar en `docs/decisions.md` D12 (reglas de horario de los bloqueos con duración máxima de 12 horas, nota recortada de hasta 500 caracteres, buffer aplicado) y D17 (respuesta `201` de `POST /admin/blocks`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
