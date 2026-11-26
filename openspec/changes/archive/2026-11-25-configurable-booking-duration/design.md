# Design

## Context

- `validateBookingSchedule` recibe `maxDurationMinutes` opcional con un valor por defecto de 8 horas; `createRoomBlock` pasa 12 horas.
- `readConfig` valida las variables de entorno con Zod y la API no inicia si alguna es inválida.
- `buildApp` construye los casos de uso con el `clock` y los registra en las rutas.
- La web limita los fines con `MAX_SLOTS = 16` en `endOptions`.
- El spec `room-availability` exige que la disponibilidad contenga solo salas, bloques y estados.

## Goals / Non-Goals

**Goals:**

- Un único lugar de configuración, leído al iniciar la API, con el mismo criterio que `buffer_minutes`: el mecanismo existe y está desactivado.
- La web y la API usan el mismo máximo, sin duplicar el valor en el frontend.

**Non-Goals:**

- Máximo por sala o por empresa.
- Interfaz de administración para cambiar el máximo.

## Decisions

### 1. Variable `BOOKING_MAX_DURATION_MINUTES`

En `envSchema`: entero no negativo, por defecto `0`, que debe ser `0` o múltiplo de 30. `readConfig` lo expone como `bookingRules.maxDurationMinutes: number | null` (`null` para `0`). En minutos, igual que `buffer_minutes`.

- *Alternativa:* horas. Se descarta: no permitiría un tope de 90 minutos y la granularidad del sistema es de 30 minutos.

### 2. Máximo opcional en la regla de dominio

`ScheduleOptions.maxDurationMinutes` pasa a `number | null`, sin valor por defecto: `null` o ausente significa sin máximo. Sin máximo, la duración solo queda limitada por el mínimo, el mismo día y el horario de atención, que ya se validan. El mensaje técnico de `INVALID_DURATION` cambia según haya máximo o no.

`createBooking` recibe `maxDurationMinutes` en sus dependencias y lo pasa a la regla; `createRoomBlock` sigue pasando 12 horas.

- *Alternativa:* mantener el valor por defecto en la regla. Se descarta: obligaría a cada llamador a pasar `null` explícito para "sin límite", y un llamador nuevo quedaría limitado por accidente.

### 3. `GET /api/v1/booking-rules`

Ruta con `config.access: 'authenticated'` en el módulo de bookings, con el schema `bookingRulesResponseSchema` de `packages/shared` (`{ maxDurationMinutes: number | null }`). `buildApp` recibe `bookingRules` en sus opciones (por defecto sin máximo), lo que permite configurarlo en los tests.

- *Alternativa:* agregar el máximo a la respuesta de disponibilidad. Se descarta: el spec `room-availability` exige que contenga solo salas, bloques y estados.

### 4. Web

`useBookingRules` con la clave `['booking-rules']` y `staleTime: Infinity` (la configuración cambia solo al reiniciar la API). `endOptions(slots, startIndex, maxDurationMinutes)` recorre hasta el fin del día y corta en el máximo cuando no es `null`. El formulario espera las reglas antes de abrirse; si fallan, usa `notifyError` y no abre.

`INVALID_DURATION` pasa a "La reserva debe durar al menos 30 minutos, terminar el mismo día y no superar la duración máxima permitida."

### 5. Tramos en la grilla

- `useOwnBookings(date)` consulta `GET /bookings?from=<fecha>&to=<fecha>&status=confirmed&pageSize=100` con la clave `['own-bookings', date]`; se invalida junto con la disponibilidad al reservar.
- `buildSegments(slots, ownBookings)` es una función pura que recorre los bloques de una sala: cada bloque libre es un segmento propio; los `own` se agrupan por la reserva que los contiene (por inicio y fin); los `occupied`, `blocked` y `past` consecutivos del mismo estado se agrupan. Un bloque `own` sin reserva conocida (la consulta falló o todavía no llegó) se agrupa con los `own` vecinos.
- El cuerpo de la grilla pasa a una grilla CSS con filas explícitas: cada segmento se ubica con `grid-row: <inicio> / span <bloques>` y `grid-column` de su sala, así un tramo ocupa sus filas y los espacios entre ellas.
- El tiempo de preparación posterior a una reserva propia llega como `occupied` (spec `room-availability`) y se muestra como un tramo ocupado aparte.

- *Alternativa:* agregar los límites de las reservas a la disponibilidad. Se descarta: su spec prohíbe exponer datos de reservas, y para las propias ya existe `GET /bookings`.

## Risks / Trade-offs

- [Cambio de comportamiento: una reserva de más de 8 horas ahora se acepta] → Es el pedido del desarrollador; queda marcado como **BREAKING** en la propuesta y registrado en D11.
- [Reservas de día completo reducen la rotación de las salas] → Es la decisión comercial que el mecanismo deja en manos del cliente.
- [El máximo cambia al reiniciar la API y una pestaña abierta conserva el anterior] → Si el cliente elige un fin que ya no es válido, la API responde `422 INVALID_DURATION` con su mensaje.
