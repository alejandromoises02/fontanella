# Proposal

## Why

El administrador necesita una visión global de cómo se usan las salas y poder intervenir: ver todas las reservas y bloqueos de todas las empresas con filtros, y cancelar una reserva ante una emergencia o una decisión comercial (D12). Como el cliente verá esa cancelación con su motivo, el motivo es obligatorio y debe quedar registrado.

## What Changes

- `GET /api/v1/admin/bookings?companyId=&roomId=&facilityId=&from=&to=&status=&type=&page=&pageSize=`: todas las reservas y bloqueos, con filtros, paginados y ordenados por inicio. Cada registro informa empresa, sala, instalación, tipo, horario, estado, quién lo creó y, si se canceló, quién, cuándo y por qué.
- `POST /api/v1/admin/bookings/:id/cancel` con `{ reason }`: cancela cualquier reserva o bloqueo confirmado, incluso si ya empezó (D12). Sin motivo responde `400 CANCELLATION_REASON_REQUIRED`.
- Las cancelaciones del administrador quedan visibles para el cliente como "canceladas por la administración" con el motivo (ya soportado por el change 9).

## Capabilities

### New Capabilities

- `admin-bookings`: consulta global de reservas y bloqueos y cancelación con motivo por parte del administrador.

### Modified Capabilities

Ninguna.

## Impact

- **Código:** `modules/bookings` (regla del motivo, caso de uso de cancelación del administrador, puerto y métodos del repositorio sin filtro de empresa, rutas `/admin`), schemas y código `CANCELLATION_REASON_REQUIRED` en `packages/shared`.
- **Fuera de alcance:** creación de bloqueos (change 11), baja de empresas con cancelación en cascada (change 12).
