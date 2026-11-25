# Design

## Context

La tabla `bookings` ya guarda los bloqueos (`type = 'block'`, `company_id` nulo, `block_type` obligatorio) y el exclusion constraint `bookings_no_overlap` cubre reservas y bloqueos por igual sobre `blocked_period`. La grilla de disponibilidad (change 8) ya muestra los bloqueos como `blocked`, y el listado y la cancelación del administrador (change 10) ya los incluyen. Falta solo la creación.

Las reglas de horario viven en `validateBookingSchedule` (`domain/booking-rules.ts`) con la duración máxima fija en 8 horas. El repositorio traduce las violaciones del constraint y de la FK de sala a `RoomNotAvailableError` y `RoomNotFoundError`.

## Goals / Non-Goals

**Goals:**
- Reutilizar las reglas de horario y la traducción de errores existentes sin duplicarlas.
- Mantener la garantía de concurrencia en la base, sin verificaciones previas en la aplicación.

**Non-Goals:**
- Nuevas columnas, migraciones o cambios al constraint.
- Bloqueos recurrentes o de varios días.

## Decisions

### 1. Duración máxima como parámetro de la regla

`validateBookingSchedule(schedule, now, { maxDurationMinutes })` con valor por defecto de 480 (reservas); el caso de uso de bloqueos pasa 720. El mensaje de `INVALID_DURATION` informa el máximo recibido. El orden de evaluación y los códigos no cambian.

**Alternativa descartada:** una función `validateBlockSchedule` separada. Duplicaría cuatro de las cinco reglas y su orden, que es justamente lo que el spec exige que sea igual.

### 2. Caso de uso `createRoomBlock` y puerto `RoomBlockRepository`

`createRoomBlock({ repository, clock })` normaliza `notes` (recorte; vacío → `null`), valida el horario y llama a `repository.createBlock({ roomId, createdByUserId, startsAt, endsAt, blockType, notes })`, que inserta con `type = 'block'` y devuelve el `AdminBookingDetail` reutilizando `findById`. Los errores del insert pasan por el mismo `toDomainError`.

**Alternativa descartada:** extender `create` de `BookingRepository`. Ese puerto modela la reserva de una empresa (`companyId` obligatorio); mezclar ambos tipos debilitaría su contrato.

### 3. Tiempo de preparación también en bloqueos

El trigger que calcula `blocked_until` se aplica a todo insert, por lo que un bloqueo también ocupa el buffer de la sala. Se mantiene: el buffer representa preparación de la sala y aplica igual tras una reunión interna. Con buffer 0 (valor por defecto) no hay diferencia.

### 4. Contrato HTTP

`POST /admin/blocks` con `config.access = 'admin'`, body `adminCreateBlockRequestSchema` (strict: `roomId` UUID, `startsAt` y `endsAt` ISO, `blockType` enum `BLOCK_TYPES`, `notes` hasta 500 caracteres opcional) y respuesta `201` con `adminBookingSchema`. Se documentan `400`, `404`, `409` y `422`. `BLOCK_TYPES` pasa a `packages/shared` y `adminBookingSchema.blockType` lo usa como enum, sin cambiar los valores que ya devuelve el listado.

## Risks / Trade-offs

- [Cambiar la firma de la regla puede alterar las reservas] → el parámetro es opcional con el valor actual; los tests de `booking-rules` y `create-booking` siguen sin cambios.
- [Restringir `blockType` a enum en la respuesta] → la base ya tiene un `CHECK` con los mismos cuatro valores, así que ningún registro existente queda fuera.
