# Design

## Context

Existen: la tabla `bookings` con el exclusion constraint `bookings_no_overlap` (código `23P01`) y el trigger que calcula `blocked_until` (change 2); `validateBookingSchedule(schedule, now)` con `BookingRuleError` (change 6); el control de acceso por ruta con `request.sessionUser` leído de la base (change 5); `AppError` traducido por el manejador central (change 4). D10 define `bookings` como el único módulo hexagonal; D2 exige un test de N solicitudes concurrentes. El pool de `pg` abre hasta 10 conexiones por defecto, suficiente para que las inserciones del test sean realmente concurrentes en la base.

## Goals / Non-Goals

**Goals:**

- Que la garantía de no solapamiento sea la de la base, no una consulta previa (D2): el caso de uso no pregunta "¿está libre?", inserta y traduce el rechazo.
- Un caso de uso probado con tests unitarios (repositorio en memoria) y un adaptador probado contra PostgreSQL real.

**Non-Goals:**

- Listar, ver o cancelar reservas (change 9).
- Reintentos ante conflicto.

## Decisions

### 1. Estructura hexagonal

```
modules/bookings/
  domain/
    booking.ts                → Booking, NewBooking
    booking-errors.ts         → RoomNotAvailableError, RoomNotFoundError
    booking-repository.ts     → puerto BookingRepository { create(newBooking): Promise<Booking> }
    booking-rules.ts          → (change 6)
  application/
    create-booking.ts         → createBooking({ repository, clock })(command)
  infrastructure/
    kysely-booking-repository.ts → adaptador: inserta y traduce 23P01 y 23503
  http/
    booking.routes.ts         → POST /bookings, traduce errores de dominio a AppError
    booking-errors.http.ts    → mapa error de dominio → (estado, código)
```

Las dependencias apuntan hacia el dominio: `application` usa el puerto; `infrastructure` y `http` conocen el dominio, nunca al revés.

### 2. Caso de uso

`createBooking({ repository, clock })` devuelve una función que recibe `{ roomId, startsAt, endsAt, companyId, userId }`:

1. `validateBookingSchedule({ startsAt, endsAt }, clock())`.
2. `repository.create({ roomId, companyId, createdByUserId: userId, startsAt, endsAt })`.

No consulta disponibilidad antes de insertar: hacerlo agregaría una consulta y una *race condition* sin mejorar la garantía (D2).

### 3. Traducción de errores de la base en el adaptador

`KyselyBookingRepository.create` captura los errores de `pg`:

- `code === '23P01'` y `constraint === 'bookings_no_overlap'` → `RoomNotAvailableError`.
- `code === '23503'` y `constraint === 'bookings_room_id_fkey'` → `RoomNotFoundError`.
- Cualquier otro → se relanza sin cambios (termina en `500`).

Así el dominio y el caso de uso no conocen códigos de PostgreSQL.

### 4. Traducción a HTTP en el adaptador de entrada

La ruta captura los errores de dominio y los relanza como `AppError`:

| Error de dominio | HTTP | Código |
|---|---|---|
| `BookingRuleError` | 422 | el de la regla |
| `RoomNotAvailableError` | 409 | `ROOM_NOT_AVAILABLE` |
| `RoomNotFoundError` | 404 | `ROOM_NOT_FOUND` |

- **Alternativa descartada:** que el manejador central de `shared/http` conozca los errores de `bookings`. Invertiría la dependencia (D10).
- **Supuesto:** `ROOM_NOT_FOUND` no está en D11; se agrega por coherencia con `BOOKING_NOT_FOUND`.

### 5. Nivel de acceso `client`

Se agrega `client` a `ACCESS_LEVELS`. El hook exige sesión y, si el rol no es `client`, responde `403 FORBIDDEN`. El administrador no tiene empresa y no puede reservar a nombre propio (D12: él crea bloqueos, change 11). La ruta usa `request.sessionUser.company.id`, que con el nivel `client` nunca es `null`.

### 6. Contrato en `packages/shared`

`createBookingRequestSchema` (`z.strictObject` con `roomId: z.uuid()` y fechas `z.iso.datetime({ offset: true })`, que exige zona horaria, D17) y `bookingSchema` (respuesta). Los usa también el formulario del frontend (change 16).

### 7. Reloj inyectado

`buildApp` recibe `clock?: () => Date` (por defecto `() => new Date()`). Los tests HTTP fijan el reloj en un lunes de 2026 para que los horarios de prueba sean válidos sin depender de la fecha real.

### 8. Rate limit de creación

`config.rateLimit` en la ruta, por defecto 30 por minuto, inyectable en `buildApp` como el del login.

### 9. Test de concurrencia

Se siembran 10 empresas con un cliente cada una, se inician 10 sesiones y se envían las 10 solicitudes con `Promise.all` sobre `app.inject`. Cada `inject` usa su propia conexión del pool, por lo que las inserciones compiten en PostgreSQL. Se verifica: un `201`, nueve `409 ROOM_NOT_AVAILABLE` y una sola fila confirmada en la base. Un segundo test igual, a nivel del repositorio, aísla la garantía de la base de la capa HTTP, y un tercero reproduce la *race condition* de forma determinista (ver Riesgos).

## Risks / Trade-offs

- [El test de concurrencia podría pasar por serialización accidental] → Los nueve rechazos no lo descartan: inserciones en serie también fallarían con `23P01`. Por eso se agrega un test determinista a nivel del repositorio: una transacción inserta sin confirmar, una segunda inserción por el mismo horario queda bloqueada esperándola y, al confirmarse la primera, falla con `RoomNotAvailableError`. Sin el exclusion constraint, la segunda se insertaría de inmediato y el test fallaría.
- [Nivel de acceso nuevo] → Modifica la spec `access-control`; los tests de declaración de rutas se actualizan con la nueva ruta.

## Migration Plan

Sin migraciones ni variables nuevas.
