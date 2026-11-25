# Proposal

## Why

El administrador necesita retirar una sala del uso comercial durante un horario libre por motivos internos: una reunión propia, mantenimiento o una reparación (D12). Hoy los bloqueos ya existen en el modelo de datos, en la grilla de disponibilidad y en el listado del administrador, pero no hay forma de crearlos.

## What Changes

- `POST /api/v1/admin/blocks` con `{ roomId, startsAt, endsAt, blockType, notes? }`: crea un bloqueo confirmado sin empresa asociada y responde `201` con el registro en el mismo formato que el listado del administrador.
- `blockType` es uno de `internal_meeting`, `maintenance`, `repair` u `other`; `notes` es opcional, se recorta y admite hasta 500 caracteres.
- El bloqueo respeta las reglas de horario de D11 (bloques de 30 minutos, lunes a viernes de 08:00 a 20:00, mismo día, no en el pasado, hasta 90 días), salvo la duración máxima, que es de 12 horas para poder bloquear un día completo.
- Si el horario se superpone con una reserva o un bloqueo confirmado, responde `409 ROOM_NOT_AVAILABLE`; la misma restricción de la base impide reservar sobre un bloqueo, incluso ante solicitudes concurrentes.

## Capabilities

### New Capabilities

- `room-blocks`: creación de bloqueos de sala por parte del administrador y su exclusión mutua con las reservas.

### Modified Capabilities

Ninguna.

## Impact

- **Código:** `modules/bookings` (regla de horario parametrizada por duración máxima, caso de uso de creación de bloqueos, método del repositorio, ruta `/admin/blocks`), schema de la solicitud y constantes de tipos de bloqueo en `packages/shared`.
- **Sin cambios de esquema:** la tabla `bookings`, sus checks y el exclusion constraint ya soportan bloqueos (change 2).
- **Fuera de alcance:** bloqueos de varios días en una sola solicitud, edición de bloqueos (se cancelan con `POST /admin/bookings/:id/cancel` del change 10) e interfaz (change 18).
