# client-bookings Specification

## Purpose

Permite que una empresa consulte y cancele sus propias reservas, con información clara sobre las cancelaciones, y garantiza que ninguna empresa pueda ver, listar ni cancelar reservas de otra.

## Requirements

### Requirement: Listado de reservas propias

`GET /api/v1/bookings` SHALL devolver solo las reservas (no los bloqueos) de la empresa del usuario de la sesión, ordenadas por inicio según `order` (`asc` por defecto o `desc`), con `{ items, page, pageSize, total }`. SHALL aceptar los filtros opcionales `status` (`confirmed` o `cancelled`), `from` y `to` (fechas `YYYY-MM-DD` locales, inclusive, por fecha de inicio), y `page` (desde 1, por defecto 1) y `pageSize` (1 a 100, por defecto 20).

#### Scenario: Solo reservas de la empresa

- **WHEN** la empresa A tiene dos reservas y la empresa B una
- **THEN** el listado de un usuario de A tiene `total` 2 y no incluye la reserva de B

#### Scenario: Filtro por estado y fechas

- **WHEN** se lista con `status=cancelled&from=2026-12-01&to=2026-12-01`
- **THEN** solo se incluyen las reservas canceladas de A que empiezan el 1 de diciembre

#### Scenario: Paginación

- **WHEN** la empresa tiene 3 reservas y se lista con `page=2&pageSize=2`
- **THEN** la respuesta tiene 1 elemento, `page` 2, `pageSize` 2 y `total` 3

#### Scenario: Orden descendente

- **WHEN** la empresa tiene reservas el 1, el 2 y el 3 de diciembre y se lista con `order=desc`
- **THEN** la respuesta las devuelve del 3 al 1 de diciembre

#### Scenario: Parámetros inválidos

- **WHEN** se lista con `pageSize=101`, con `from` posterior a `to`, con un rango de más de 366 días, con `order=random` o con un parámetro desconocido
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Detalle de una reserva

Cada reserva SHALL informar `id`, sala (`id`, `name`), instalación (`id`, `name`), `startsAt`, `endsAt`, `status`, `createdAt` y `cancellation`: `null` si está confirmada, o `{ cancelledAt, cancelledBy, reason }` si está cancelada, donde `cancelledBy` vale `company` o `admin` y `reason` puede ser `null`. `GET /api/v1/bookings/:id` SHALL devolver una reserva de la empresa, y SHALL responder `404 BOOKING_NOT_FOUND` si no existe o es de otra empresa.

#### Scenario: Reserva propia

- **WHEN** un usuario de A consulta una reserva de A
- **THEN** la respuesta es `200` con la reserva, su sala y su instalación

#### Scenario: Reserva de otra empresa

- **WHEN** un usuario de A consulta una reserva de B
- **THEN** la respuesta es `404` con código `BOOKING_NOT_FOUND`, igual que para una reserva inexistente

#### Scenario: Cancelada por la administración

- **WHEN** el administrador canceló una reserva de A con el motivo `Mantenimiento de urgencia`
- **THEN** la reserva informa `cancelledBy` `admin` y `reason` `Mantenimiento de urgencia`

### Requirement: Cancelación de una reserva propia

`POST /api/v1/bookings/:id/cancel` SHALL cancelar una reserva confirmada de la empresa que todavía no empezó, registrando la fecha y el usuario que cancela, y SHALL responder `200` con la reserva cancelada. La sala SHALL quedar disponible de inmediato para ese horario.

#### Scenario: Cancelación exitosa

- **WHEN** un usuario de A cancela una reserva futura de A
- **THEN** la respuesta es `200` con `status` `cancelled` y `cancelledBy` `company`
- **AND** se puede crear una nueva reserva en ese mismo horario y sala

#### Scenario: Reserva de otra empresa

- **WHEN** un usuario de A intenta cancelar una reserva de B
- **THEN** la respuesta es `404` con código `BOOKING_NOT_FOUND` y la reserva de B sigue confirmada

#### Scenario: Reserva ya cancelada

- **WHEN** se intenta cancelar una reserva ya cancelada
- **THEN** la respuesta es `409` con código `BOOKING_ALREADY_CANCELLED`

#### Scenario: Reserva ya iniciada

- **WHEN** se intenta cancelar una reserva cuyo inicio es anterior o igual a la hora actual
- **THEN** la respuesta es `422` con código `BOOKING_ALREADY_STARTED`

### Requirement: Cancelaciones simultáneas

Ante dos solicitudes simultáneas de cancelación de la misma reserva, SHALL concretarse exactamente una; la otra SHALL responder `409 BOOKING_ALREADY_CANCELLED`.

#### Scenario: Doble cancelación simultánea

- **WHEN** se envían al mismo tiempo dos cancelaciones de la misma reserva
- **THEN** una responde `200` y la otra `409` con código `BOOKING_ALREADY_CANCELLED`

### Requirement: Acceso solo para clientes

Las tres rutas SHALL tener nivel de acceso `client`: sin sesión responden `401` y el administrador recibe `403 FORBIDDEN`.

#### Scenario: Administrador en el listado de cliente

- **WHEN** el administrador consulta `GET /api/v1/bookings`
- **THEN** la respuesta es `403` con código `FORBIDDEN`
