# company-management Specification

## Purpose

Permite al administrador incorporar empresas clientes y darlas de baja de forma lógica, liberando sus reservas futuras sin perder el historial que usan las métricas.

## Requirements

### Requirement: Listado de empresas activas

`GET /api/v1/admin/companies` SHALL devolver las empresas activas ordenadas por nombre, cada una con `id`, `name` y `createdAt`. Las empresas dadas de baja SHALL NOT aparecer.

#### Scenario: Empresa dada de baja

- **WHEN** hay dos empresas activas y una dada de baja
- **THEN** el listado devuelve solo las dos activas, ordenadas por nombre

#### Scenario: Solo administradores

- **WHEN** un cliente llama a cualquier ruta de `/api/v1/admin/companies`
- **THEN** la respuesta es `403`

### Requirement: Alta de empresas

`POST /api/v1/admin/companies` con `{ "name" }` SHALL crear una empresa activa y SHALL responder `201` con `id`, `name` y `createdAt`. El nombre SHALL recortarse y tener de 1 a 100 caracteres; si no, la respuesta SHALL ser `400` con código `VALIDATION_ERROR`. Un nombre igual al de otra empresa activa, sin distinguir mayúsculas, SHALL responder `409` con código `COMPANY_NAME_TAKEN`.

#### Scenario: Alta exitosa

- **WHEN** el administrador da de alta la empresa `  Nimbus Labs  `
- **THEN** la respuesta es `201` con `name` `Nimbus Labs`
- **AND** la empresa aparece en `GET /api/v1/admin/companies`

#### Scenario: Nombre en uso

- **WHEN** existe la empresa activa `Atlas Consulting` y el administrador da de alta `atlas consulting`
- **THEN** la respuesta es `409` con código `COMPANY_NAME_TAKEN`

#### Scenario: Nombre de una empresa dada de baja

- **WHEN** la empresa `Acme` fue dada de baja y el administrador da de alta `Acme`
- **THEN** la respuesta es `201`

#### Scenario: Nombre vacío o demasiado largo

- **WHEN** el administrador envía un nombre de solo espacios o de más de 100 caracteres
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Usuario demo de la empresa

El alta SHALL crear, en la misma transacción, un usuario cliente de la empresa con el nombre de la empresa, de modo que la empresa aparezca en `GET /api/v1/auth/demo-users` y se pueda iniciar sesión como ella. Es un supuesto del login simulado (D4): en producción los usuarios se darían de alta por separado.

#### Scenario: Empresa nueva en el login

- **WHEN** el administrador da de alta `Nimbus Labs` y luego se consulta `GET /api/v1/auth/demo-users`
- **THEN** aparece un usuario cliente de `Nimbus Labs`
- **AND** al iniciar sesión con ese usuario puede reservar una sala

### Requirement: Vista previa de la baja

`GET /api/v1/admin/companies/:id/deletion-preview` SHALL devolver la empresa y sus reservas confirmadas que todavía no empezaron, con `count` y, por cada una, `id`, sala, `startsAt` y `endsAt`, ordenadas por inicio. Las reservas pasadas, en curso y canceladas SHALL NOT incluirse. Una empresa inexistente o dada de baja SHALL responder `404` con código `COMPANY_NOT_FOUND`.

#### Scenario: Reservas afectadas

- **WHEN** la empresa tiene dos reservas futuras confirmadas, una futura cancelada y una pasada
- **THEN** la vista previa informa `count` 2 con esas dos reservas

#### Scenario: Empresa inexistente

- **WHEN** se pide la vista previa de un `id` que no existe o de una empresa dada de baja
- **THEN** la respuesta es `404` con código `COMPANY_NOT_FOUND`

### Requirement: Baja de empresas

`DELETE /api/v1/admin/companies/:id` SHALL, en una única transacción, cancelar todas las reservas confirmadas de la empresa que todavía no empezaron, registrando al administrador, la fecha y el motivo `Baja del cliente`, y registrar la fecha de baja de la empresa. SHALL responder `200` con `id`, `name`, `deletedAt` y `cancelledBookings`. Las reservas pasadas y en curso SHALL conservarse sin cambios. Una empresa inexistente o ya dada de baja SHALL responder `404` con código `COMPANY_NOT_FOUND`.

#### Scenario: Baja con reservas futuras

- **WHEN** el administrador da de baja una empresa con dos reservas futuras y una pasada
- **THEN** la respuesta es `200` con `cancelledBookings` 2
- **AND** las dos reservas futuras quedan canceladas por `admin` con el motivo `Baja del cliente` y la pasada sigue confirmada
- **AND** los horarios liberados se pueden reservar

#### Scenario: Reserva creada después de la vista previa

- **WHEN** la vista previa informa una reserva, la empresa crea otra y luego el administrador confirma la baja
- **THEN** `cancelledBookings` es 2 y ninguna reserva futura de la empresa queda confirmada

#### Scenario: Efecto sobre la sesión y el login

- **WHEN** una empresa fue dada de baja
- **THEN** sus usuarios no aparecen en `GET /api/v1/auth/demo-users` y una sesión vigente recibe `401` con código `COMPANY_INACTIVE`
- **AND** la empresa sigue apareciendo en el listado de reservas del administrador

#### Scenario: Baja repetida

- **WHEN** el administrador da de baja una empresa ya dada de baja
- **THEN** la respuesta es `404` con código `COMPANY_NOT_FOUND`
