# Design

## Context

Existen la tabla `bookings` con `period`, `blocked_period` (incluye el tiempo de preparación) y `status` (change 2); `toLocalParts` en `modules/bookings/domain/local-time.ts`, que convierte un instante a fecha, día de la semana y minutos locales de Argentina (change 6); el control de acceso con `request.sessionUser` leído de la base (change 5); y `AppError` traducido por el manejador central. D10 define `rooms` como módulo de lectura, sin puertos ni adaptadores. D17 exige que la disponibilidad nunca exponga datos de reservas ajenas.

## Goals / Non-Goals

**Goals:**

- Una sola consulta a la base por grilla, y el cálculo de estados en una función pura con tests unitarios.
- Que el aislamiento entre empresas no dependa de que la ruta "se acuerde" de ocultar campos: la respuesta solo puede contener estados.

**Non-Goals:**

- Grillas de varios días o de todas las instalaciones a la vez.
- Caché.

## Decisions

### 1. Módulo `rooms`

```
modules/rooms/
  rooms.queries.ts       → findFacilitiesWithRooms(db), findFacility(db, id), findDayOccupancy(db, facilityId, from, to)
  availability-grid.ts   → buildAvailabilityGrid({ date, rooms, occupancy, viewerCompanyId, now }) (pura)
  availability-date.ts   → validateAvailabilityDate(date, now)
  rooms.routes.ts        → GET /facilities, GET /availability
```

### 2. Una consulta por grilla

`findDayOccupancy` trae las reservas y bloqueos confirmados de las salas de la instalación cuyo `blocked_period` se cruza con el día (`&& tstzrange(08:00, 20:00)` en instantes UTC). Usa el índice GiST del exclusion constraint, que ya indexa `(room_id, blocked_period)`. Devuelve solo `room_id`, `type`, `company_id`, `starts_at`, `ends_at` y `blocked_until`: `company_id` se usa para calcular `own` y nunca sale del módulo.

### 3. Grilla pura y prioridad de estados

`buildAvailabilityGrid` recorre los 24 bloques por sala y aplica la prioridad de la spec: `past` → `own` → `blocked` → `occupied` → `free`. Un bloque está ocupado por una reserva si se cruza con `[starts_at, ends_at)`, y por su tiempo de preparación si se cruza con `[ends_at, blocked_until)`.

- `past` tiene la mayor prioridad: un bloque iniciado no se puede reservar aunque sea propio.
- El tiempo de preparación se muestra como `occupied` y no como `own`: no es tiempo de uso de la empresa, y la grilla de un cliente no debe mostrar como propia una franja que no reservó. **Supuesto** registrado en la spec.
- `past` extiende los cuatro estados de D17. **Supuesto**: sin él, un bloque libre que ya empezó aparecería como `free` y la reserva fallaría con `422 BOOKING_IN_PAST`.

### 4. Hora local a instante

Se agrega `localTimeToInstant(date, minutesOfDay)` en `local-time.ts`: parte de `Date.UTC` con la hora local, mide el desplazamiento de la zona en ese instante con `toLocalParts` y lo corrige. Así se calculan los inicios de bloque y los límites del día sin fijar `-03:00` (mismo criterio que el change 6). También se exporta `addLocalDays`, hoy privada en `booking-rules.ts`, para reutilizarla.

### 5. Fechas consultables

`validateAvailabilityDate` aplica las mismas restricciones que `booking-rules` a nivel de día (hábil, no anterior a hoy, hasta el día 90) y lanza `AppError` con los mismos códigos. Reutiliza los códigos y el criterio de fecha local del change 6, por lo que el frontend traduce los mismos mensajes.

- **Alternativa descartada:** devolver una grilla vacía para fines de semana. Obliga al frontend a distinguir "cerrado" de "sin salas".

### 6. Contrato en `packages/shared`

`facilitiesResponseSchema`, `availabilityQuerySchema` (`date` con `z.iso.date()` y `facilityId` con `z.uuid()`, objeto estricto) y `availabilityResponseSchema` (`date`, `facility { id, name }`, `rooms [{ id, name, capacity, slots [{ startsAt, status }] }]`). El schema de respuesta no tiene campos para datos de reservas; la serialización de Fastify descarta cualquier campo que no esté declarado, lo que refuerza el aislamiento.

### 7. Acceso y código nuevo

Ambas rutas son `authenticated` (D17: cualquier rol). `FACILITY_NOT_FOUND` (404) se agrega a `ERROR_CODES` por coherencia con `ROOM_NOT_FOUND`. El reloj inyectado en `buildApp` (change 7) se reutiliza para `past` y para la validación de la fecha.

## Risks / Trade-offs

- [Estado `past` no previsto en D17] → Supuesto documentado; se actualiza D17.
- [Una consulta por grilla con `company_id` en memoria] → `company_id` no está en el schema de respuesta, por lo que no puede serializarse aunque una ruta futura lo intente.

## Migration Plan

Sin migraciones ni variables nuevas.
