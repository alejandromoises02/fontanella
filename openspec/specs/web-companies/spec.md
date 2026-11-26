# web-companies Specification

## Purpose

Permite al administrador ver las empresas clientes activas, dar de alta nuevas y dar de baja una empresa sabiendo de antemano qué reservas futuras se cancelarán.

## Requirements

### Requirement: Listado de empresas

La página `/admin/companies` SHALL mostrar las empresas activas de `GET /api/v1/admin/companies`, en el orden de la respuesta, con su nombre y su fecha de alta.

#### Scenario: Empresas activas

- **WHEN** el administrador abre `/admin/companies` y la API devuelve "Atlas Consulting", dada de alta el 2 de septiembre de 2026, y "Brightline Studio"
- **THEN** la página muestra "Atlas Consulting" con "Alta: 2 sep 2026" y luego "Brightline Studio"

### Requirement: Alta de empresas en la interfaz

La página SHALL ofrecer un campo "Nueva empresa" y el botón "Dar de alta". El nombre vacío o solo con espacios SHALL mostrar "Indique el nombre de la empresa." sin enviar nada. Al confirmar, SHALL enviar `POST /api/v1/admin/companies` con el nombre, mostrar "Empresa dada de alta", vaciar el campo y volver a consultar el listado. Un rechazo SHALL mostrar el mensaje traducido de su código y conservar el nombre escrito.

#### Scenario: Alta exitosa

- **WHEN** el administrador escribe "Nimbus Labs" y elige "Dar de alta"
- **THEN** la interfaz envía el alta con `name` "Nimbus Labs", muestra "Empresa dada de alta" y "Nimbus Labs" aparece en el listado

#### Scenario: Nombre en uso

- **WHEN** la API responde `409` con código `COMPANY_NAME_TAKEN`
- **THEN** la interfaz muestra el mensaje traducido de ese código y el campo conserva el nombre

#### Scenario: Nombre vacío

- **WHEN** el administrador elige "Dar de alta" con el campo vacío
- **THEN** el formulario muestra "Indique el nombre de la empresa." y no se envía ninguna solicitud

### Requirement: Baja con vista previa

Cada empresa SHALL ofrecer "Dar de baja", que SHALL consultar `GET /api/v1/admin/companies/:id/deletion-preview` y abrir una confirmación con la cantidad de reservas futuras que se cancelarán y, por cada una, la sala, la fecha y el horario; sin reservas futuras SHALL indicarlo. Al confirmar, SHALL enviar `DELETE /api/v1/admin/companies/:id`, mostrar "Empresa dada de baja" con la cantidad de reservas canceladas de la respuesta y volver a consultar el listado.

#### Scenario: Baja con reservas futuras

- **WHEN** el administrador elige "Dar de baja" en "Driftwood Logistics" y la vista previa informa 3 reservas
- **THEN** la confirmación muestra "Se cancelarán 3 reservas futuras." y las tres reservas con su sala, fecha y horario
- **AND** al confirmar y responder la API con `cancelledBookings` 3, la interfaz muestra "Empresa dada de baja" y "Se cancelaron 3 reservas." y la empresa deja de aparecer

#### Scenario: Sin reservas futuras

- **WHEN** la vista previa informa `count` 0
- **THEN** la confirmación muestra "No tiene reservas futuras."

#### Scenario: Volver sin dar de baja

- **WHEN** el administrador elige "Volver" en la confirmación
- **THEN** no se envía ninguna baja y la empresa sigue en el listado

### Requirement: Empresas en pantalla angosta

En una ventana de menos de 768 px de ancho, el alta y cada empresa SHALL mostrarse apilados, y la página SHALL NOT desbordarse horizontalmente.

#### Scenario: Empresas en un teléfono

- **WHEN** el administrador abre `/admin/companies` con una ventana de 390 px
- **THEN** el campo "Nueva empresa" ocupa todo el ancho, "Dar de alta" queda debajo, y el ancho del documento no supera el de la ventana
