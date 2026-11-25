# Proposal

## Why

La base de datos garantiza que no haya solapamientos (change 2), pero no conoce las reglas de negocio de D11: bloques de 30 minutos, horario de atención, duración, reservas en el pasado y anticipación máxima. Si no se validan antes de crear una reserva o un bloqueo, se guardan horarios que la grilla no puede mostrar y las métricas de ocupación quedan distorsionadas. Estas reglas son el núcleo del dominio de reservas y conviene tenerlas probadas de forma aislada antes del caso de uso de creación (change 7).

## What Changes

- Reglas de dominio puras (sin base de datos ni HTTP) que validan el horario de una reserva frente a la hora actual:
  - Inicio y fin en bloques de 30 minutos.
  - Duración entre 30 minutos y 8 horas, dentro del mismo día.
  - Lunes a viernes de 08:00 a 20:00, hora de Argentina.
  - Sin inicio en el pasado.
  - Inicio hasta 90 días hacia adelante.
- Un error de dominio por regla, con el código estable de D11 para que la API y el frontend lo traduzcan.
- Los códigos `INVALID_TIME_SLOT`, `INVALID_DURATION`, `OUTSIDE_BUSINESS_HOURS`, `BOOKING_IN_PAST` y `BOOKING_TOO_FAR_AHEAD` se agregan al catálogo compartido.

## Capabilities

### New Capabilities

- `booking-rules`: reglas que debe cumplir el horario de una reserva o bloqueo antes de persistirse.

### Modified Capabilities

Ninguna.

## Impact

- **Código nuevo:** `apps/api/src/modules/bookings/domain` (primer código del módulo hexagonal de reservas, D10) y códigos en `packages/shared`.
- **Sin dependencias nuevas:** la zona horaria se resuelve con `Intl`, incluido en Node.
- **Sin cambios de API HTTP:** la traducción de estos errores a `422` llega con el endpoint de creación (change 7).
- **Fuera de alcance:** feriados, regla de cancelación (`BOOKING_ALREADY_STARTED`, change 9) y solapamientos (los resuelve la base, change 2).
