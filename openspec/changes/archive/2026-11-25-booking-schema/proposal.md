# Proposal

## Why

La garantía central del sistema es que una sala nunca quede reservada dos veces en el mismo horario, incluso ante solicitudes simultáneas (D2). Esa garantía vive en la base de datos, por lo que la tabla `bookings` con su exclusion constraint debe existir antes de construir la API de reservas, los bloqueos, la cancelación y las métricas (changes 6 a 14).

## What Changes

- Nueva tabla `bookings` que almacena reservas de empresas y bloqueos de sala, con las columnas, checks e índices de D16.
- Rangos de tiempo generados por la base a partir de inicio y fin: el período ocupado (para métricas) y el período bloqueado (para la exclusión), ambos semiabiertos `[inicio, fin)` (D11).
- Cálculo del fin del bloqueo a partir del tiempo de preparación de la sala, hecho por la base al insertar (D11, `buffer_minutes`).
- Exclusion constraint que rechaza solapamientos entre reservas y bloqueos confirmados de una misma sala; las canceladas no bloquean (D2).
- Checks de coherencia: reserva frente a bloqueo, estado válido y cancelación que registra cuándo y quién.
- Extensión `btree_gist`, necesaria para combinar igualdad de sala y solapamiento de rangos en un mismo índice GiST.

## Capabilities

### New Capabilities

- `booking-persistence`: reglas de persistencia de reservas y bloqueos (pertenencia a sala, empresa y usuario, intervalos válidos, tiempo de preparación, ausencia de solapamientos, estado y cancelación).

### Modified Capabilities

Ninguna.

## Impact

- **Código:** nuevas migraciones en `apps/api/migrations`, tipos de la tabla en `schema.ts` y helpers de test en `apps/api/test`.
- **Dependencias:** ninguna de npm; la extensión `btree_gist` viene incluida en la imagen oficial de PostgreSQL.
- **Contrato para changes siguientes:** el nombre del constraint de solapamiento (`bookings_no_overlap`) es el que la API traduce a `ROOM_NOT_AVAILABLE` (409) en el change 7.
- **Sin cambios de API HTTP.**
- **Fuera de alcance:** reglas de horario de D11 (change 6), test de N reservas concurrentes (change 7), motivo obligatorio cuando cancela el administrador (dominio, change 10) y reservas en el seed (change 13).
