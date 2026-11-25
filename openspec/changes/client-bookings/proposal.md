# Proposal

## Why

Un cliente ya puede reservar, pero no puede ver sus reservas ni cancelarlas. El enunciado señala que "no siempre queda claro que la sala volvió a estar disponible": la cancelación debe liberar la sala de inmediato y el cliente debe ver claramente qué reservas tiene y cuáles se cancelaron, incluso cuando las canceló la administración. Además, D4 exige que ninguna empresa pueda ver, listar ni cancelar reservas de otra.

## What Changes

- `GET /api/v1/bookings?from=&to=&status=&page=&pageSize=`: reservas de la empresa del usuario, paginadas y ordenadas por inicio.
- `GET /api/v1/bookings/:id`: una reserva de la empresa; si es de otra empresa o no existe, `404 BOOKING_NOT_FOUND`.
- `POST /api/v1/bookings/:id/cancel`: cancela una reserva propia antes de su inicio; la sala queda libre de inmediato (D2, D11).
- Cada reserva informa sala, instalación, horario, estado y, si se canceló, cuándo, si la canceló la empresa o la administración, y el motivo (D12).
- Errores: `BOOKING_ALREADY_CANCELLED` (409) y `BOOKING_ALREADY_STARTED` (422).
- Cancelación atómica: dos cancelaciones simultáneas de la misma reserva producen una sola cancelación.

## Capabilities

### New Capabilities

- `client-bookings`: consulta y cancelación de las reservas propias de una empresa, con aislamiento entre empresas.

### Modified Capabilities

Ninguna.

## Impact

- **Código:** `modules/bookings` (regla de cancelación, casos de uso, métodos del repositorio con `companyId` obligatorio, rutas) y schemas en `packages/shared`.
- **Fuera de alcance:** listado global y cancelación con motivo del administrador (change 10); bloqueos (change 11).
