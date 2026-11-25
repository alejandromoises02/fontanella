# Design

## Context

El módulo `bookings` es hexagonal (D10): dominio con `Booking`, reglas de horario y errores; caso de uso `createBooking`; puerto `BookingRepository` con `create`; adaptador `KyselyBookingRepository`; rutas que traducen errores de dominio a `AppError`. El nivel de acceso `client` garantiza `request.sessionUser.company` no nulo. D4 y D17 exigen que el `companyId` salga siempre de la sesión, que los métodos de repositorio de cliente lo reciban como parámetro obligatorio y que los recursos de otra empresa respondan `404`. D11 define la cancelación: solo reservas propias, antes de su inicio, con borrado lógico.

## Goals / Non-Goals

**Goals:**

- Que sea imposible pedirle al repositorio una reserva sin indicar la empresa: el aislamiento está en la firma del método, no en la disciplina de quien lo llama.
- Cancelación atómica ante solicitudes simultáneas.

**Non-Goals:**

- Cancelación por el administrador y su motivo obligatorio (change 10).
- Edición o reprogramación de reservas.

## Decisions

### 1. Puerto nuevo con empresa obligatoria

```ts
interface CompanyBookingRepository {
  findForCompany(companyId, bookingId): Promise<BookingDetail | undefined>;
  listForCompany(companyId, filters): Promise<{ items: BookingDetail[]; total: number }>;
  cancelForCompany(companyId, bookingId, cancelledByUserId, now): Promise<BookingDetail | undefined>;
}
```

`companyId` es siempre el primer parámetro. `BookingDetail` agrega a `Booking` la sala, la instalación y la cancelación. El listado filtra `type = 'booking'`: los bloqueos no pertenecen a ninguna empresa.

Es un puerto separado de `BookingRepository` (que mantiene solo `create`): cada caso de uso depende de lo que usa, y el adaptador `KyselyBookingRepository` implementa ambos. Además permite que el commit del caso de uso compile antes de que el adaptador implemente los métodos nuevos.

### 2. Regla de cancelación pura

`assertCancellable(booking, now)` en el dominio lanza `BookingAlreadyCancelledError` si `status = 'cancelled'` y `BookingAlreadyStartedError` si `startsAt <= now`, en ese orden. Se prueba con tests unitarios.

### 3. Caso de uso con actualización condicional

`cancelBooking({ repository, clock })({ companyId, bookingId, userId })`:

1. `findForCompany`; si no existe → `BookingNotFoundError` (también cuando es de otra empresa).
2. `assertCancellable(booking, now)`.
3. `cancelForCompany`, que ejecuta `UPDATE ... SET status = 'cancelled', cancelled_at, cancelled_by_user_id WHERE id AND company_id AND status = 'confirmed' AND starts_at > now RETURNING`.
4. Si la actualización no afecta filas (otra solicitud ganó entre los pasos 1 y 3), se relee la reserva y se vuelve a aplicar `assertCancellable`, que ahora informa el motivo real.

- **Por qué la condición en el `UPDATE`:** el paso 2 solo no basta; dos solicitudes simultáneas pasarían ambas la verificación. La condición `status = 'confirmed'` hace que PostgreSQL serialice las dos actualizaciones sobre la misma fila: la segunda ve la fila ya cancelada y no la modifica.
- **Alternativa descartada:** `SELECT ... FOR UPDATE` en una transacción. Funciona, pero agrega una transacción explícita para lograr lo mismo que una sola sentencia condicional.

### 4. Cancelación visible para el cliente

`cancellation.cancelledBy` se deriva del rol del usuario que canceló (`cancelled_by_user_id` → `users.role`): `admin` o `company`. `reason` es `cancellation_reason`. Así el cliente ve "Cancelada por la administración" con el motivo (D12) sin exponer qué usuario administrador fue.

### 5. Filtros y paginación

`listBookingsQuerySchema` (objeto estricto): `status` opcional, `from` y `to` con `z.iso.date()`, `page` y `pageSize` con `z.coerce.number().int()`. Un `refine` exige `from <= to` y un rango de hasta 366 días (**supuesto**: D17 pide un rango máximo sin fijarlo; un año cubre la consulta de "mis reservas"). Las fechas se convierten a instantes con `localTimeToInstant` (desde las 00:00 de `from` hasta las 00:00 del día siguiente a `to`). El total sale de un `count(*)` con los mismos filtros.

### 6. Errores y códigos

| Error de dominio | HTTP | Código |
|---|---|---|
| `BookingNotFoundError` | 404 | `BOOKING_NOT_FOUND` |
| `BookingAlreadyCancelledError` | 409 | `BOOKING_ALREADY_CANCELLED` |
| `BookingAlreadyStartedError` | 422 | `BOOKING_ALREADY_STARTED` |

Los tres códigos ya están definidos en D11 y D17; se agregan a `ERROR_CODES` y al mapa `toHttpError` existente.

### 7. Rutas

`GET /bookings`, `GET /bookings/:id` y `POST /bookings/:id/cancel` con acceso `client`, en el mismo plugin que `POST /bookings`. `:id` se valida con `z.uuid()`: un identificador mal formado responde `400`.

## Risks / Trade-offs

- [Dos consultas para el listado (página y total)] → Aceptable con el volumen del sistema; ambas filtran por `company_id`, que tiene índice `(company_id, starts_at)`.
- [Relectura tras una actualización sin filas] → Solo ocurre ante una carrera; el resultado sigue siendo consistente porque la segunda lectura ve el estado confirmado por la base.

## Migration Plan

Sin migraciones ni variables nuevas.
