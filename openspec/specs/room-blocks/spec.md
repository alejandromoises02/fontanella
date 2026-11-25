# room-blocks Specification

## Purpose

Permite al administrador bloquear una sala en un horario libre por motivos internos, de modo que ningún cliente pueda reservarla durante ese período.

## Requirements

### Requirement: Creación de bloqueos

`POST /api/v1/admin/blocks` con `{ roomId, startsAt, endsAt, blockType, notes? }` SHALL crear un bloqueo confirmado sin empresa, con el administrador como creador, y SHALL responder `201` con el registro en el formato del listado del administrador (`type` `block`, `company` `null`). `blockType` SHALL ser `internal_meeting`, `maintenance`, `repair` u `other`. `notes` SHALL recortarse y, si queda vacío, guardarse como `null`.

#### Scenario: Bloqueo por mantenimiento

- **WHEN** el administrador bloquea una sala libre de 10:00 a 12:00 de un día hábil futuro con `blockType` `maintenance` y `notes` `Cambio de proyector`
- **THEN** la respuesta es `201` con `type` `block`, `company` `null`, `status` `confirmed` y el administrador como `createdBy`
- **AND** el bloqueo aparece en `GET /api/v1/admin/bookings?type=block`

#### Scenario: Nota en blanco

- **WHEN** el administrador crea un bloqueo con `notes` igual a `"   "`
- **THEN** la respuesta es `201` con `notes` `null`

#### Scenario: Datos inválidos

- **WHEN** se crea un bloqueo con `blockType` `vacation`, con `notes` de más de 500 caracteres, sin `roomId` o con un `roomId` que no es un UUID
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

#### Scenario: Sala inexistente

- **WHEN** se crea un bloqueo para un `roomId` que no existe
- **THEN** la respuesta es `404` con código `ROOM_NOT_FOUND`

#### Scenario: Solo administradores

- **WHEN** un cliente envía `POST /api/v1/admin/blocks`
- **THEN** la respuesta es `403` y no se crea ningún bloqueo

### Requirement: Reglas de horario de los bloqueos

Un bloqueo SHALL cumplir las reglas de horario de las reservas, evaluadas en el mismo orden y con los mismos códigos `422` (`INVALID_TIME_SLOT`, `INVALID_DURATION`, `OUTSIDE_BUSINESS_HOURS`, `BOOKING_IN_PAST`, `BOOKING_TOO_FAR_AHEAD`), salvo la duración: SHALL durar entre 30 minutos y 12 horas dentro del mismo día.

#### Scenario: Día completo

- **WHEN** el administrador bloquea una sala de 08:00 a 20:00 de un día hábil futuro
- **THEN** la respuesta es `201`

#### Scenario: Fuera del horario de atención

- **WHEN** el administrador bloquea una sala de 19:00 a 21:00 o un sábado
- **THEN** la respuesta es `422` con código `OUTSIDE_BUSINESS_HOURS`

#### Scenario: Horario no alineado

- **WHEN** el administrador bloquea una sala de 10:15 a 11:00
- **THEN** la respuesta es `422` con código `INVALID_TIME_SLOT`

#### Scenario: En el pasado

- **WHEN** el administrador bloquea un horario que ya empezó
- **THEN** la respuesta es `422` con código `BOOKING_IN_PAST`

### Requirement: Exclusión mutua entre bloqueos y reservas

Un bloqueo y una reserva confirmados de la misma sala SHALL NOT superponerse, considerando el tiempo de preparación de la sala. Crear un bloqueo sobre una reserva o un bloqueo confirmado SHALL responder `409` con código `ROOM_NOT_AVAILABLE`, y crear una reserva sobre un bloqueo confirmado SHALL responder lo mismo. Ante solicitudes simultáneas sobre el mismo horario, SHALL crearse como máximo un registro. Un bloqueo cancelado SHALL liberar el horario.

#### Scenario: Bloqueo sobre una reserva

- **WHEN** una empresa tiene una reserva confirmada de 10:00 a 11:00 y el administrador bloquea esa sala de 10:30 a 12:00
- **THEN** la respuesta es `409` con código `ROOM_NOT_AVAILABLE` y la reserva sigue confirmada

#### Scenario: Reserva sobre un bloqueo

- **WHEN** la sala tiene un bloqueo confirmado de 10:00 a 12:00 y un cliente reserva de 11:00 a 11:30
- **THEN** la respuesta es `409` con código `ROOM_NOT_AVAILABLE`
- **AND** la grilla de disponibilidad muestra esos bloques como `blocked` para el cliente, sin el motivo

#### Scenario: Solicitudes simultáneas

- **WHEN** se envían al mismo tiempo un bloqueo y varias reservas para el mismo horario de una sala
- **THEN** exactamente una solicitud responde `201` y las demás `409` con código `ROOM_NOT_AVAILABLE`

#### Scenario: Bloqueo cancelado

- **WHEN** el administrador cancela un bloqueo y luego un cliente reserva ese horario
- **THEN** la reserva se crea con `201`
