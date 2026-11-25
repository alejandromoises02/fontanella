# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Reglas y caso de uso de bloqueos

Commit propuesto: `feat(api): add room block creation use case`

- [x] 1.1 Escribir los tests unitarios de `validateBookingSchedule` con `maxDurationMinutes` 720 (acepta 08:00 a 20:00, rechaza más de 12 h con `INVALID_DURATION`, mantiene el orden de las demás reglas) y de `createRoomBlock` con un repositorio en memoria (valida el horario antes de insertar, recorta `notes`, nota en blanco → `null`, registra al administrador como creador), y registrar el RED
- [x] 1.2 Implementar el parámetro de duración máxima, `NewRoomBlock`, `createBlock` en el puerto `RoomBlockRepository` y `createRoomBlock` (design, decisiones 1 y 2); verificar que los tests 1.1 y los de `booking-rules` y `create-booking` pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Persistencia de bloqueos

Commit propuesto: `feat(api): persist room blocks`

- [x] 2.1 Escribir los tests de integración de `createBlock` (inserta con `type` `block` y sin empresa y devuelve el detalle, sala inexistente → `RoomNotFoundError`, sobre una reserva → `RoomNotAvailableError`, una reserva sobre el bloqueo → `RoomNotAvailableError`, buffer de la sala aplicado, bloqueo cancelado libera el horario, un bloqueo y N reservas simultáneas → exactamente uno se crea), y registrar el RED
- [x] 2.2 Implementar `createBlock` en `KyselyBookingRepository` reutilizando `toDomainError` y `findById` (design, decisiones 2 y 3); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoint de bloqueos

Commit propuesto: `feat(api): add admin room block endpoint`

- [x] 3.1 Escribir los tests HTTP de `room-blocks` (bloqueo por mantenimiento visible en `/admin/bookings?type=block`, nota en blanco, datos inválidos, sala inexistente, cliente `403`, día completo, fuera del horario, no alineado, en el pasado, bloqueo sobre reserva, reserva sobre bloqueo con la grilla en `blocked` sin motivo, bloqueo cancelado libera el horario) y la expectativa de la ruta como `admin` en el test de niveles, y registrar el RED
- [x] 3.2 Implementar `BLOCK_TYPES` y `adminCreateBlockRequestSchema` en `packages/shared`, el enum en `adminBookingSchema.blockType` y la ruta `POST /admin/blocks` con su registro en `app.ts` (design, decisión 4); verificar que los tests 3.1 y los de `admin-bookings` pasan (GREEN)
- [x] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local: el administrador bloquea una sala, un cliente recibe `409` al reservar ese horario y ve `blocked` en la grilla, el administrador cancela el bloqueo y el cliente reserva; eliminar los registros de prueba al terminar
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/domain/booking-rules.test.ts` (custom maximum duration), `test/bookings/application/create-room-block.test.ts` | `expected 'INVALID_DURATION' to be undefined` para 08:00 a 20:00 y el mensaje seguía diciendo 8 horas; `Cannot find module` para `create-room-block.js`. Los tests de "más de 12 horas" y "mantiene las demás reglas" pasaban desde el inicio porque fijan comportamiento ya compartido con las reservas |
| 2.1 | `test/bookings/infrastructure/room-block-repository.test.ts` (7 tests) | `repository.createBlock is not a function`: el adaptador no implementaba `RoomBlockRepository` |
| 3.1 | `test/http/room-blocks.test.ts` (15 tests), `test/http/access-control.test.ts` | `404`: no existía `POST /admin/blocks`; el test de niveles no encontraba la ruta. **Falso positivo:** "bloqueo cancelado libera el horario" pasaba porque el bloqueo no se creaba; se le agregaron asserts de `201` al crear y `200` al cancelar. **Test corregido:** la expectativa de la grilla incluía `endsAt`, que los bloques de disponibilidad no exponen |

## Notas de implementación

- `createBlock` se declaró en un puerto propio, `RoomBlockRepository`, y no en `AdminBookingRepository` como decía el design: agregarlo a ese puerto dejaba `KyselyBookingRepository` sin compilar hasta el grupo 2 y el commit del grupo 1 no pasaba `typecheck`. El adaptador implementa ambos puertos en el grupo 2.
- `BLOCK_TYPES` se agregó en `packages/shared` sin quitarlo de `apps/api/src/shared/database/schema.ts`, igual que `BOOKING_TYPES`, que ya existe en ambos: el esquema de la base no depende del paquete compartido.
- `AdminBookingDetail.blockType` pasó de `string` a `BlockType` para que coincida con el enum de la respuesta.

## Verificación manual (tarea 3.3)

Con `pnpm dev:api` y la base local, sala Focus el 2/12: la grilla de Ana estaba libre; el administrador creó un bloqueo `repair` de 10:00 a 12:00 (`201`, `company` `null`, creador Admin); Ana recibió `409 ROOM_NOT_AVAILABLE` al reservar 11:00 a 11:30 y vio esos cuatro bloques como `blocked`, sin el tipo ni la nota; Ana en `POST /admin/blocks` recibió `403`; el administrador canceló el bloqueo (`200`) y Ana reservó 11:00 a 11:30 (`201`). Sin errores en el log. El bloqueo y la reserva de prueba se eliminaron.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D12 (reglas de horario de los bloqueos con duración máxima de 12 horas, nota recortada de hasta 500 caracteres, buffer aplicado) y D17 (respuesta `201` de `POST /admin/blocks`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
