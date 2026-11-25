# Proposal

## Why

Para reservar, un cliente necesita ver qué horarios de cada sala están libres en un día. Sin una grilla de disponibilidad, solo puede probar horarios a ciegas y recibir `409`. Es el último endpoint que necesita el flujo del cliente en la interfaz y habilita el trabajo en paralelo del frontend (D18).

## What Changes

- `GET /api/v1/facilities`: instalaciones con sus salas (D17), para elegir dónde reservar.
- `GET /api/v1/availability?date=&facilityId=`: grilla del día en bloques de 30 minutos de 08:00 a 20:00, por sala, con el estado de cada bloque: `free`, `occupied`, `blocked`, `own` y `past`.
- Aislamiento: la grilla nunca expone datos de reservas de otras empresas, solo el estado del bloque.
- Nuevo código de error `FACILITY_NOT_FOUND`.

## Capabilities

### New Capabilities

- `room-availability`: listado de instalaciones y salas, y estado de cada bloque horario de un día para quien consulta.

### Modified Capabilities

Ninguna.

## Impact

- **Código nuevo:** módulo de lectura `modules/rooms` (D10, sin capas extra), schemas de respuesta en `packages/shared`.
- **Supuestos a revisar:** estado `past` para bloques de hoy que ya empezaron (extiende los cuatro estados de D17); el tiempo de preparación posterior a una reserva se muestra como `occupied`; fechas en fin de semana o fuera de la ventana de 90 días responden `422` con los códigos de `booking-rules`.
- **Fuera de alcance:** disponibilidad de varios días, filtros por capacidad.
