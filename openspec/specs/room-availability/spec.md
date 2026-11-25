# room-availability Specification

## Purpose

Permite que quien usa el sistema vea las instalaciones y salas disponibles y, para un día y una instalación, el estado de cada bloque de 30 minutos de cada sala, sin exponer datos de reservas de otras empresas.

## Requirements

### Requirement: Instalaciones y salas

`GET /api/v1/facilities` SHALL requerir sesión y SHALL devolver todas las instalaciones ordenadas por nombre, cada una con `id`, `name`, `address` y sus salas (`id`, `name`, `capacity`) ordenadas por nombre.

#### Scenario: Catálogo del seed

- **WHEN** un usuario con sesión consulta `GET /api/v1/facilities` sobre la base con el seed
- **THEN** la respuesta es `200` con las dos instalaciones y sus salas con capacidad

#### Scenario: Sin sesión

- **WHEN** se consulta `GET /api/v1/facilities` sin sesión
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

### Requirement: Grilla del día

`GET /api/v1/availability?date=YYYY-MM-DD&facilityId=` SHALL requerir sesión y SHALL devolver, para cada sala de la instalación, los 24 bloques de 30 minutos de 08:00 a 20:00 hora de Argentina del día pedido, cada uno con su inicio en ISO 8601 y su estado.

#### Scenario: Día sin reservas

- **WHEN** se consulta un día hábil futuro sin reservas
- **THEN** cada sala tiene 24 bloques, el primero a las 08:00 y el último a las 19:30 hora local, todos `free`

#### Scenario: Parámetros inválidos

- **WHEN** se consulta sin `facilityId` o con una fecha que no tiene formato `YYYY-MM-DD`
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Estado de cada bloque

El estado de un bloque SHALL ser, en este orden de prioridad: `past` si el bloque ya empezó; `own` si lo ocupa una reserva confirmada de la empresa de quien consulta; `blocked` si lo ocupa un bloqueo confirmado; `occupied` si lo ocupa una reserva confirmada de otra empresa o el tiempo de preparación de cualquier reserva o bloqueo; `free` en otro caso. Las reservas canceladas SHALL NOT afectar el estado.

#### Scenario: Reserva propia

- **WHEN** la empresa de quien consulta tiene una reserva de 10:00 a 11:00
- **THEN** los bloques de 10:00 y 10:30 de esa sala son `own`

#### Scenario: Reserva de otra empresa

- **WHEN** otra empresa tiene una reserva de 10:00 a 11:00
- **THEN** los bloques de 10:00 y 10:30 de esa sala son `occupied`

#### Scenario: Bloqueo de sala

- **WHEN** la sala tiene un bloqueo de mantenimiento de 14:00 a 15:00
- **THEN** los bloques de 14:00 y 14:30 son `blocked`

#### Scenario: Tiempo de preparación

- **WHEN** una sala con tiempo de preparación de 30 minutos tiene una reserva propia de 10:00 a 11:00
- **THEN** el bloque de 11:00 es `occupied`

#### Scenario: Reserva cancelada

- **WHEN** una reserva de 10:00 a 11:00 fue cancelada
- **THEN** los bloques de 10:00 y 10:30 son `free`

#### Scenario: Bloques ya iniciados

- **WHEN** a las 10:10 de hoy se consulta el día de hoy
- **THEN** los bloques de 08:00 a 10:00 son `past` y el de 10:30 no lo es

#### Scenario: Administrador

- **WHEN** el administrador consulta un día con reservas de empresas
- **THEN** esos bloques son `occupied`, porque el administrador no tiene empresa

### Requirement: Sin datos de otras empresas

La respuesta de disponibilidad SHALL contener solo salas, bloques y estados. SHALL NOT incluir identificadores de reservas, empresas, usuarios, notas ni tipos de bloqueo.

#### Scenario: Respuesta sin datos ajenos

- **WHEN** otra empresa tiene una reserva en el día consultado
- **THEN** la respuesta no contiene el identificador de esa reserva ni el de esa empresa

### Requirement: Fechas consultables

La fecha SHALL ser un día hábil (lunes a viernes) y estar entre hoy y 90 días hacia adelante, en fecha local. Un sábado o domingo SHALL responder `422 OUTSIDE_BUSINESS_HOURS`; una fecha anterior a hoy, `422 BOOKING_IN_PAST`; una posterior al día 90, `422 BOOKING_TOO_FAR_AHEAD`.

#### Scenario: Fin de semana

- **WHEN** se consulta un sábado
- **THEN** la respuesta es `422` con código `OUTSIDE_BUSINESS_HOURS`

#### Scenario: Día pasado

- **WHEN** se consulta el día de ayer
- **THEN** la respuesta es `422` con código `BOOKING_IN_PAST`

#### Scenario: Más de 90 días

- **WHEN** se consulta el día 91
- **THEN** la respuesta es `422` con código `BOOKING_TOO_FAR_AHEAD`

### Requirement: Instalación inexistente

Si `facilityId` no corresponde a una instalación, la API SHALL responder `404` con código `FACILITY_NOT_FOUND`.

#### Scenario: Instalación que no existe

- **WHEN** se consulta un `facilityId` con formato válido que no existe
- **THEN** la respuesta es `404` con código `FACILITY_NOT_FOUND`
