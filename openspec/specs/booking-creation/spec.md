# booking-creation Specification

## Purpose

Permite que un cliente reserve una sala en un horario libre, a nombre de su empresa, con respuestas claras cuando el horario no es válido o la sala ya está ocupada, y garantiza que ante solicitudes simultáneas por el mismo horario solo una se concrete.

## Requirements

### Requirement: Creación de una reserva

`POST /api/v1/bookings` con `{ "roomId", "startsAt", "endsAt" }` SHALL crear una reserva confirmada y SHALL responder `201` con `id`, `roomId`, `startsAt`, `endsAt`, `status` y `createdAt`. Las fechas SHALL enviarse en ISO 8601 con zona horaria.

#### Scenario: Reserva exitosa

- **WHEN** un cliente con sesión envía una sala existente y un horario válido y libre
- **THEN** la respuesta es `201` con la reserva en estado `confirmed`
- **AND** la reserva queda guardada en la base

#### Scenario: Fecha sin zona horaria

- **WHEN** se envía `startsAt` como `2026-12-01T10:00:00`, sin zona horaria
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Empresa y creador tomados de la sesión

La reserva SHALL quedar asociada a la empresa del usuario de la sesión y SHALL registrar a ese usuario como creador. El body SHALL NOT aceptar campos distintos de `roomId`, `startsAt` y `endsAt`.

#### Scenario: Empresa de la sesión

- **WHEN** un cliente de la empresa A crea una reserva
- **THEN** la reserva queda guardada con la empresa A y con ese usuario como creador

#### Scenario: Empresa en el body

- **WHEN** un cliente envía `companyId` en el body
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR` y no se crea ninguna reserva

### Requirement: Reglas de horario

Un horario que incumple las reglas de `booking-rules` SHALL responder `422` con el código de la regla incumplida, sin crear la reserva. La validación SHALL usar la hora actual del servidor.

#### Scenario: Horario fuera de bloque

- **WHEN** se envía una reserva de 10:15 a 11:00
- **THEN** la respuesta es `422` con código `INVALID_TIME_SLOT`

#### Scenario: Reserva en el pasado

- **WHEN** se envía una reserva que empieza antes de la hora actual del servidor
- **THEN** la respuesta es `422` con código `BOOKING_IN_PAST`

### Requirement: Sala ocupada

Si el horario se superpone con una reserva o bloqueo confirmado de la misma sala, considerando su tiempo de preparación, la API SHALL responder `409` con código `ROOM_NOT_AVAILABLE`, sin revelar datos de la reserva existente.

#### Scenario: Horario ocupado

- **WHEN** ya existe una reserva confirmada de 10:00 a 11:00 y se envía otra de 10:30 a 11:30 en la misma sala
- **THEN** la respuesta es `409` con código `ROOM_NOT_AVAILABLE`
- **AND** el cuerpo no incluye la empresa ni el identificador de la reserva existente

### Requirement: Sala inexistente

Si `roomId` no corresponde a una sala, la API SHALL responder `404` con código `ROOM_NOT_FOUND`.

#### Scenario: Sala que no existe

- **WHEN** se envía un `roomId` con formato válido que no existe
- **THEN** la respuesta es `404` con código `ROOM_NOT_FOUND`

### Requirement: Solicitudes simultáneas

Ante varias solicitudes simultáneas por la misma sala y un horario superpuesto, SHALL crearse exactamente una reserva; las demás SHALL responder `409 ROOM_NOT_AVAILABLE`.

#### Scenario: Diez solicitudes simultáneas

- **WHEN** clientes de distintas empresas envían al mismo tiempo 10 solicitudes por la misma sala y horario
- **THEN** exactamente una responde `201` y las otras 9 responden `409` con código `ROOM_NOT_AVAILABLE`
- **AND** la base tiene una sola reserva confirmada para ese horario

### Requirement: Límite de creación de reservas

`POST /api/v1/bookings` SHALL tener un límite de solicitudes por IP más estricto que el general (por defecto 30 por minuto), con la respuesta `429 RATE_LIMITED`.

#### Scenario: Demasiadas creaciones

- **WHEN** un cliente supera el límite de creaciones de la ventana
- **THEN** la siguiente solicitud recibe `429` con código `RATE_LIMITED`

### Requirement: Empresa activa al crear

Una reserva SHALL NOT crearse para una empresa dada de baja, aunque la baja se confirme mientras la solicitud está en curso. En ese caso la respuesta SHALL ser `401` con código `COMPANY_INACTIVE`. Ante una reserva y una baja simultáneas, la reserva SHALL rechazarse o quedar cancelada por la baja; nunca SHALL quedar confirmada una reserva futura de una empresa dada de baja.

#### Scenario: Reserva y baja simultáneas

- **WHEN** un cliente envía varias reservas futuras al mismo tiempo que el administrador da de baja su empresa
- **THEN** cada reserva responde `201` o `401` con código `COMPANY_INACTIVE`
- **AND** después de la baja la empresa no tiene reservas futuras confirmadas
