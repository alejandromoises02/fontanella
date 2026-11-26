# booking-rules Specification

## Purpose

Define las reglas que debe cumplir el horario de una reserva o un bloqueo antes de guardarse, para que todas las reservas encajen en la grilla de 30 minutos, respeten el horario de atención y no se hagan en el pasado ni con demasiada anticipación.

## Requirements

### Requirement: Horario evaluado en hora de Argentina

Las reglas de horario SHALL evaluarse en la zona horaria `America/Argentina/Buenos_Aires`, aunque las fechas se reciban y almacenen en UTC. Cuando un horario incumple varias reglas, SHALL informarse solo la primera, en este orden: bloques de 30 minutos, duración, horario de atención, pasado y anticipación.

#### Scenario: Conversión a hora local

- **WHEN** se valida una reserva que empieza el martes `2026-12-01T11:00:00Z` y termina a las `12:00:00Z`
- **THEN** se evalúa como de 08:00 a 09:00 del martes 1 de diciembre en Argentina y es válida

#### Scenario: Varias reglas incumplidas

- **WHEN** se valida una reserva de 07:15 a 07:45, hora local
- **THEN** el error informado es `INVALID_TIME_SLOT`

### Requirement: Bloques de 30 minutos

El inicio y el fin SHALL coincidir con un bloque de 30 minutos (minuto `00` o `30`, sin segundos ni milisegundos). Si no, SHALL rechazarse con `INVALID_TIME_SLOT`.

#### Scenario: Horarios en bloque

- **WHEN** se valida una reserva de 10:00 a 11:30
- **THEN** es válida

#### Scenario: Minuto fuera de bloque

- **WHEN** se valida una reserva de 10:15 a 11:00
- **THEN** se rechaza con `INVALID_TIME_SLOT`

#### Scenario: Segundos en el horario

- **WHEN** se valida una reserva que termina a las 11:00:30
- **THEN** se rechaza con `INVALID_TIME_SLOT`

### Requirement: Duración permitida

La duración SHALL ser de al menos 30 minutos y la reserva SHALL empezar y terminar el mismo día. Si hay una duración máxima configurada, la reserva SHALL NOT superarla; sin máximo configurado, no hay otro límite que el horario de atención. Si no se cumple, SHALL rechazarse con `INVALID_DURATION`.

#### Scenario: Duraciones en el límite

- **WHEN** se valida una reserva de 30 minutos y otra de 8 horas (de 09:00 a 17:00) sin máximo configurado
- **THEN** ambas son válidas

#### Scenario: Día completo sin máximo

- **WHEN** se valida una reserva de 08:00 a 20:00 sin máximo configurado
- **THEN** es válida

#### Scenario: Fin igual o anterior al inicio

- **WHEN** se valida una reserva cuyo fin es igual o anterior a su inicio
- **THEN** se rechaza con `INVALID_DURATION`

#### Scenario: Más de 8 horas

- **WHEN** se valida una reserva de 08:00 a 16:30 sin máximo configurado
- **THEN** es válida

#### Scenario: Más que el máximo configurado

- **WHEN** el máximo configurado es de 240 minutos y se valida una reserva de 10:00 a 14:30
- **THEN** se rechaza con `INVALID_DURATION`

#### Scenario: Igual al máximo configurado

- **WHEN** el máximo configurado es de 240 minutos y se valida una reserva de 10:00 a 14:00
- **THEN** es válida

#### Scenario: Distinto día

- **WHEN** se valida una reserva que empieza un día y termina al día siguiente
- **THEN** se rechaza con `INVALID_DURATION`

### Requirement: Horario de atención

La reserva SHALL caer de lunes a viernes, con inicio desde las 08:00 y fin hasta las 20:00, hora local. Si no, SHALL rechazarse con `OUTSIDE_BUSINESS_HOURS`.

#### Scenario: Límites del horario

- **WHEN** se valida un viernes una reserva de 08:00 a 09:00 y otra de 19:30 a 20:00
- **THEN** ambas son válidas

#### Scenario: Antes de la apertura

- **WHEN** se valida una reserva de 07:30 a 08:30
- **THEN** se rechaza con `OUTSIDE_BUSINESS_HOURS`

#### Scenario: Después del cierre

- **WHEN** se valida una reserva de 19:30 a 20:30
- **THEN** se rechaza con `OUTSIDE_BUSINESS_HOURS`

#### Scenario: Fin de semana

- **WHEN** se valida una reserva un sábado o un domingo dentro de 08:00 a 20:00
- **THEN** se rechaza con `OUTSIDE_BUSINESS_HOURS`

### Requirement: Sin reservas en el pasado

El inicio SHALL ser igual o posterior al momento de la validación. Si no, SHALL rechazarse con `BOOKING_IN_PAST`.

#### Scenario: Inicio ya pasado

- **WHEN** a las 10:10 se valida una reserva que empieza a las 10:00 del mismo día
- **THEN** se rechaza con `BOOKING_IN_PAST`

#### Scenario: Próximo bloque

- **WHEN** a las 10:10 se valida una reserva que empieza a las 10:30 del mismo día
- **THEN** es válida

### Requirement: Anticipación máxima

La fecha local de inicio SHALL ser como máximo 90 días posterior a la fecha local del momento de la validación. Si no, SHALL rechazarse con `BOOKING_TOO_FAR_AHEAD`.

#### Scenario: Día 90

- **WHEN** se valida una reserva para dentro de 90 días, en un día hábil
- **THEN** es válida

#### Scenario: Día 91

- **WHEN** se valida una reserva para dentro de 91 días, en un día hábil
- **THEN** se rechaza con `BOOKING_TOO_FAR_AHEAD`

### Requirement: Duración máxima configurable

La duración máxima de las reservas SHALL definirse con la variable de entorno `BOOKING_MAX_DURATION_MINUTES`, global para todas las salas. El valor `0` o la variable sin definir SHALL significar sin máximo. Un valor mayor que `0` SHALL ser un entero múltiplo de 30; en otro caso la API SHALL NOT iniciar y SHALL informar el motivo. Los bloqueos de sala SHALL mantener su máximo propio de 12 horas.

#### Scenario: Sin definir

- **WHEN** la configuración se lee sin `BOOKING_MAX_DURATION_MINUTES`
- **THEN** las reservas no tienen duración máxima

#### Scenario: Máximo definido

- **WHEN** la configuración se lee con `BOOKING_MAX_DURATION_MINUTES=240`
- **THEN** una reserva de más de 4 horas se rechaza con `422` y código `INVALID_DURATION`

#### Scenario: Valor inválido

- **WHEN** la configuración se lee con `BOOKING_MAX_DURATION_MINUTES=45`
- **THEN** la lectura falla con un mensaje que menciona `BOOKING_MAX_DURATION_MINUTES`

#### Scenario: Bloqueos con un máximo de reservas definido

- **WHEN** el máximo de reservas es de 240 minutos y el administrador bloquea una sala de 08:00 a 20:00
- **THEN** el bloqueo se crea

### Requirement: Consulta de las reglas de reserva

`GET /api/v1/booking-rules` SHALL requerir sesión y SHALL responder `200` con `{ "maxDurationMinutes" }`: el máximo configurado en minutos, o `null` si no hay máximo.

#### Scenario: Sin máximo

- **WHEN** un cliente con sesión consulta `GET /api/v1/booking-rules` y no hay máximo configurado
- **THEN** la respuesta es `200` con `{ "maxDurationMinutes": null }`

#### Scenario: Con máximo

- **WHEN** un cliente con sesión consulta `GET /api/v1/booking-rules` con un máximo de 240 minutos
- **THEN** la respuesta es `200` con `{ "maxDurationMinutes": 240 }`

#### Scenario: Sin sesión

- **WHEN** se consulta `GET /api/v1/booking-rules` sin cookie de sesión
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`
