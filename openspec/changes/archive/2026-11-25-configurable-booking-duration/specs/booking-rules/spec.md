# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
