# web-error-messages Specification

## Purpose

Convierte los códigos de error estables de la API en mensajes en español que explican al usuario qué pasó y, cuando corresponde, cómo resolverlo.

## Requirements

### Requirement: Mensaje por código de error

La interfaz SHALL mostrar para cada código de error de la API un mensaje en español definido en la interfaz, y SHALL NOT mostrar el `message` técnico que envía la API. Cada código de `packages/shared` SHALL tener su mensaje; los de D11 SHALL usar los textos de esa decisión.

#### Scenario: Sala ocupada

- **WHEN** la API responde `409` con código `ROOM_NOT_AVAILABLE`
- **THEN** la interfaz muestra "La sala ya está reservada en ese horario."

#### Scenario: Fuera del horario

- **WHEN** la API responde `422` con código `OUTSIDE_BUSINESS_HOURS`
- **THEN** la interfaz muestra "Fuera del horario disponible: lunes a viernes de 8 a 20 h."

#### Scenario: Todos los códigos traducidos

- **WHEN** se revisan los códigos de error definidos en `packages/shared`
- **THEN** cada uno tiene un mensaje en español en la interfaz

### Requirement: Errores sin código conocido

Ante una respuesta que no tiene el formato de error de la API o con un código desconocido, la interfaz SHALL mostrar el mensaje genérico "Ocurrió un error inesperado. Vuelva a intentarlo más tarde." Ante un fallo de red SHALL mostrar "No se pudo conectar con el servidor. Revise su conexión y vuelva a intentarlo."

#### Scenario: Respuesta sin formato de error

- **WHEN** la API responde `502` con un cuerpo HTML
- **THEN** la interfaz muestra el mensaje genérico

#### Scenario: Sin conexión

- **WHEN** una solicitud falla por un error de red
- **THEN** la interfaz muestra el mensaje de error de conexión

### Requirement: Identificador de la solicitud

Cuando la respuesta de error incluye `requestId`, la notificación del error SHALL mostrarlo como referencia para soporte.

#### Scenario: Error con identificador

- **WHEN** la API responde un error con `requestId` `b6f1c2e0`
- **THEN** la notificación muestra el mensaje traducido y la referencia `b6f1c2e0`
