# api-errors Specification

## Purpose

Define cómo responde la API cuando una solicitud falla, con un formato único y códigos estables que el frontend traduce a mensajes comprensibles para el usuario.

## Requirements

### Requirement: Formato único de error

Toda respuesta de error de la API SHALL tener el cuerpo `{ "error": { "code", "message", "details", "requestId" } }`. `code` SHALL ser un código estable del catálogo compartido, `message` SHALL ser un texto en inglés para desarrolladores, `details` SHALL ser un objeto (vacío si no hay detalle) y `requestId` SHALL coincidir con el identificador del request.

#### Scenario: Error con el formato único

- **WHEN** una solicitud falla por cualquier motivo cubierto por esta especificación
- **THEN** la respuesta tiene `error.code`, `error.message`, `error.details` y `error.requestId`
- **AND** su `Content-Type` es `application/json`

### Requirement: Identificador de request

Cada request SHALL recibir un identificador UUID generado por el servidor, devuelto en el header `x-request-id` de toda respuesta. El servidor SHALL ignorar un `x-request-id` enviado por el cliente.

#### Scenario: Identificador en la respuesta

- **WHEN** se envía cualquier request
- **THEN** la respuesta incluye el header `x-request-id` con un UUID
- **AND** si la respuesta es un error, `error.requestId` tiene el mismo valor

#### Scenario: Identificador del cliente ignorado

- **WHEN** se envía un request con el header `x-request-id: abc`
- **THEN** el `x-request-id` de la respuesta es un UUID generado por el servidor

### Requirement: Error de validación

Una solicitud cuyo body, query string o parámetros no cumplan el schema de la ruta SHALL recibir `400` con código `VALIDATION_ERROR` y, en `details.issues`, un elemento por problema con la ubicación (`body`, `querystring` o `params`), la ruta del campo y un mensaje. Un campo desconocido en un schema estricto SHALL considerarse un problema de validación. Un body con JSON mal formado SHALL recibir `400` con código `VALIDATION_ERROR`.

#### Scenario: Campo inválido

- **WHEN** se envía un body con un campo obligatorio ausente
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`
- **AND** `details.issues` incluye la ubicación `body` y la ruta de ese campo

#### Scenario: Campo desconocido

- **WHEN** se envía un body con un campo que el schema estricto no declara
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

#### Scenario: JSON mal formado

- **WHEN** se envía un body con `Content-Type: application/json` que no es JSON válido
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Ruta inexistente

Una solicitud a una ruta o método no registrado SHALL recibir `404` con código `NOT_FOUND`.

#### Scenario: Ruta desconocida

- **WHEN** se envía `GET /api/v1/unknown`
- **THEN** la respuesta es `404` con código `NOT_FOUND`

### Requirement: Body demasiado grande

Un body mayor a 100 KB SHALL recibir `413` con código `PAYLOAD_TOO_LARGE`, sin llegar a la lógica de la ruta.

#### Scenario: Body de más de 100 KB

- **WHEN** se envía un body JSON de más de 100 KB
- **THEN** la respuesta es `413` con código `PAYLOAD_TOO_LARGE`

### Requirement: Error interno sin detalles

Un error no previsto SHALL recibir `500` con código `INTERNAL_ERROR` y un mensaje genérico. La respuesta SHALL NOT incluir el mensaje original del error ni su stack trace. El error SHALL quedar registrado en el log junto con el `requestId`.

#### Scenario: Excepción no controlada

- **WHEN** una ruta lanza un error inesperado con el mensaje `secret detail`
- **THEN** la respuesta es `500` con código `INTERNAL_ERROR`
- **AND** el cuerpo no contiene `secret detail` ni un stack trace
- **AND** el log registra el error con el mismo `requestId`
