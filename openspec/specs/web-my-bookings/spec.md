# web-my-bookings Specification

## Purpose

Permite al cliente ver las reservas de su empresa y cancelar las que todavía no empezaron, sabiendo en todo momento que la sala vuelve a quedar disponible.

## Requirements

### Requirement: Reservas próximas

La página `/my-bookings` SHALL mostrar en la vista "Próximas" las reservas confirmadas de la empresa desde la fecha actual, según `GET /api/v1/bookings?status=confirmed&from=<hoy>`, ordenadas por inicio, con la fecha, el horario en hora de Argentina, la sala y la instalación de cada una. Sin reservas, SHALL mostrar "No tiene reservas próximas." con un enlace a "Reservar una sala".

#### Scenario: Reservas de la empresa

- **WHEN** la empresa tiene una reserva en Boardroom, Downtown, el jueves 26 de noviembre de 10:00 a 11:00
- **THEN** la vista "Próximas" muestra "jueves, 26 de noviembre", "10:00 a 11:00", "Boardroom" y "Downtown"

#### Scenario: Sin reservas próximas

- **WHEN** la empresa no tiene reservas confirmadas desde hoy
- **THEN** la vista muestra "No tiene reservas próximas." y un enlace a `/`

### Requirement: Reservas canceladas

La vista "Canceladas" SHALL mostrar las reservas canceladas de la empresa (`status=cancelled&order=desc`), de la más reciente a la más antigua, indicando "Cancelada por su empresa" o "Cancelada por la administración" según `cancelledBy`, y el motivo cuando existe.

#### Scenario: Cancelada por la administración

- **WHEN** la administración canceló una reserva con el motivo "Mantenimiento de urgencia"
- **THEN** la vista "Canceladas" la muestra con "Cancelada por la administración" y "Mantenimiento de urgencia"

#### Scenario: Cancelada por la empresa

- **WHEN** la empresa canceló una reserva sin motivo
- **THEN** la vista "Canceladas" la muestra con "Cancelada por su empresa"

#### Scenario: Más recientes primero

- **WHEN** el cliente abre la vista "Canceladas"
- **THEN** la interfaz consulta con `order=desc`

### Requirement: Historial

La vista "Historial" SHALL mostrar las reservas confirmadas de la empresa que empezaron antes de la fecha actual (`status=confirmed&to=<ayer>&order=desc`), de la más reciente a la más antigua, sin la acción de cancelar. Sin reservas, SHALL mostrar "Todavía no tiene reservas realizadas."

#### Scenario: Reservas ya realizadas

- **WHEN** la empresa tuvo reservas el 10 y el 20 de noviembre y hoy es 26 de noviembre
- **THEN** la vista "Historial" consulta con `to=2026-11-25` y `order=desc` y muestra primero la del 20 de noviembre
- **AND** ninguna reserva ofrece "Cancelar reserva"

#### Scenario: Sin historial

- **WHEN** la empresa todavía no tiene reservas realizadas
- **THEN** la vista muestra "Todavía no tiene reservas realizadas."

### Requirement: Paginación

Cuando una vista tiene más de 20 reservas, la página SHALL ofrecer controles de paginación que consulten la página correspondiente.

#### Scenario: Segunda página

- **WHEN** la empresa tiene 25 reservas próximas y el cliente elige la página 2
- **THEN** la interfaz consulta `page=2` y muestra las 5 reservas restantes

### Requirement: Cancelación con confirmación

Cada reserva próxima que todavía no empezó SHALL ofrecer "Cancelar reserva". La acción SHALL pedir confirmación con la sala, la fecha y el horario antes de enviar `POST /api/v1/bookings/:id/cancel`. Si la respuesta es `200`, la interfaz SHALL mostrar "Reserva cancelada" y que la sala vuelve a estar disponible en ese horario, y SHALL actualizar el listado y la disponibilidad.

#### Scenario: Cancelar una reserva

- **WHEN** el cliente elige "Cancelar reserva" en Boardroom de 10:00 a 11:00, confirma y la API responde `200`
- **THEN** la interfaz muestra "Reserva cancelada" y "Boardroom vuelve a estar disponible de 10:00 a 11:00."
- **AND** la reserva deja de aparecer en "Próximas"

#### Scenario: Volver atrás

- **WHEN** el cliente elige "Cancelar reserva" y en la confirmación elige "Volver"
- **THEN** no se envía ninguna solicitud y la reserva sigue en "Próximas"

#### Scenario: Reserva que ya empezó

- **WHEN** una reserva de hoy ya empezó
- **THEN** la vista "Próximas" la muestra sin la acción "Cancelar reserva"

### Requirement: Cancelación rechazada

Si la API rechaza la cancelación, la interfaz SHALL mostrar el mensaje traducido del código y SHALL actualizar el listado y la disponibilidad.

#### Scenario: Ya cancelada desde otra pestaña

- **WHEN** el cliente confirma la cancelación y la API responde `409` con código `BOOKING_ALREADY_CANCELLED`
- **THEN** la interfaz muestra "La reserva ya estaba cancelada." y vuelve a consultar el listado

### Requirement: Lista en pantalla angosta

En una ventana de menos de 768 px de ancho, cada reserva de `/my-bookings` SHALL mostrar sus datos apilados (fecha y horario, sala e instalación, estado y acciones), y la página SHALL NOT desbordarse horizontalmente en ninguna de sus vistas.

#### Scenario: Reserva próxima en un teléfono

- **WHEN** un cliente con una ventana de 390 px abre la vista "Próximas" con una reserva en Boardroom, Downtown
- **THEN** la fecha y el horario se ven arriba, la sala y la instalación debajo, y "Cancelar reserva" debajo de ambos
- **AND** el ancho del documento no supera el de la ventana
