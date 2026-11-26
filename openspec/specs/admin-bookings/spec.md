# admin-bookings Specification

## Purpose

Da al administrador una visión global de las reservas y bloqueos de todas las empresas y le permite cancelar cualquiera de ellos dejando registrado un motivo que el cliente afectado puede leer.

## Requirements

### Requirement: Listado global

`GET /api/v1/admin/bookings` SHALL devolver reservas y bloqueos de todas las empresas, ordenados por inicio ascendente, con `{ items, page, pageSize, total }`. SHALL aceptar los filtros opcionales `companyId`, `roomId`, `facilityId`, `status` (`confirmed` o `cancelled`), `type` (`booking` o `block`), `from` y `to` (fechas `YYYY-MM-DD` locales, inclusive, hasta 366 días), y `page` y `pageSize` (1 a 100, por defecto 20).

#### Scenario: Todas las empresas y bloqueos

- **WHEN** hay una reserva de la empresa A, una de la empresa B y un bloqueo
- **THEN** el listado tiene `total` 3

#### Scenario: Filtros combinados

- **WHEN** se lista con `companyId` de A y `status=confirmed`
- **THEN** solo se incluyen las reservas confirmadas de A

#### Scenario: Filtro por tipo e instalación

- **WHEN** se lista con `type=block` y el `facilityId` de una instalación
- **THEN** solo se incluyen los bloqueos de las salas de esa instalación

#### Scenario: Parámetros inválidos

- **WHEN** se lista con `type=meeting`, con un `companyId` que no es un UUID o con un rango de más de 366 días
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Datos de cada registro

Cada registro SHALL informar `id`, `type`, empresa (`id`, `name`) o `null` para un bloqueo, sala, instalación, `blockType` y `notes` (o `null`), `startsAt`, `endsAt`, `status`, el usuario que lo creó (`id`, `name`), `createdAt` y `cancellation`: `null` o `{ cancelledAt, cancelledBy: { id, name, role }, reason }`.

#### Scenario: Reserva cancelada por un cliente

- **WHEN** un cliente canceló su reserva
- **THEN** el registro informa `cancelledBy` con el nombre del cliente, `role` `client` y `reason` `null`

### Requirement: Cancelación por el administrador

`POST /api/v1/admin/bookings/:id/cancel` con `{ "reason" }` SHALL cancelar una reserva o bloqueo confirmado que todavía no empezó, según la hora del servidor, registrando la fecha, el administrador y el motivo, y SHALL responder `200` con el registro cancelado. La sala SHALL quedar disponible de inmediato para ese horario. Un registro que ya empezó se considera cumplido y SHALL responder `422` con código `BOOKING_ALREADY_STARTED` sin cambios, igual que en la cancelación del cliente.

#### Scenario: Cancelación con motivo

- **WHEN** el administrador cancela una reserva futura con el motivo `Mantenimiento de urgencia`
- **THEN** la respuesta es `200` con `status` `cancelled` y el motivo registrado
- **AND** el cliente de esa empresa ve la reserva cancelada por `admin` con ese motivo

#### Scenario: Reserva ya iniciada

- **WHEN** el administrador cancela una reserva que empezó hace 30 minutos
- **THEN** la respuesta es `422` con código `BOOKING_ALREADY_STARTED` y la reserva sigue confirmada

#### Scenario: Reserva inexistente

- **WHEN** el administrador cancela un identificador que no existe
- **THEN** la respuesta es `404` con código `BOOKING_NOT_FOUND`

#### Scenario: Reserva ya cancelada

- **WHEN** el administrador cancela una reserva ya cancelada
- **THEN** la respuesta es `409` con código `BOOKING_ALREADY_CANCELLED`

### Requirement: Motivo obligatorio

El motivo SHALL ser un texto de 1 a 500 caracteres después de quitar los espacios de los extremos. Si falta o queda vacío, la API SHALL responder `400` con código `CANCELLATION_REASON_REQUIRED` sin cancelar. Un motivo de más de 500 caracteres o un campo desconocido en el body SHALL responder `400 VALIDATION_ERROR`.

#### Scenario: Sin motivo

- **WHEN** el administrador cancela sin `reason` o con `reason` igual a `"   "`
- **THEN** la respuesta es `400` con código `CANCELLATION_REASON_REQUIRED` y la reserva sigue confirmada

#### Scenario: Motivo demasiado largo

- **WHEN** el administrador cancela con un motivo de 501 caracteres
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Solo para el administrador

Las dos rutas SHALL tener nivel de acceso `admin`: un cliente recibe `403 FORBIDDEN` y sin sesión `401`.

#### Scenario: Cliente en la administración

- **WHEN** un cliente consulta `GET /api/v1/admin/bookings`
- **THEN** la respuesta es `403` con código `FORBIDDEN`
