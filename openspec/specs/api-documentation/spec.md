# api-documentation Specification

## Purpose

Publica el contrato de la API como especificación OpenAPI generada desde los mismos schemas que validan las solicitudes, para que desarrolladores y evaluadores puedan explorarla sin leer el código.

## Requirements

### Requirement: Especificación OpenAPI

La API SHALL publicar en `GET /api/docs/json` una especificación OpenAPI 3 generada desde los schemas de las rutas, que incluya todas las rutas de `/api/v1` con sus respuestas.

#### Scenario: Especificación generada

- **WHEN** se consulta `GET /api/docs/json`
- **THEN** la respuesta es `200` con un documento OpenAPI 3
- **AND** incluye la ruta `/api/v1/health` con sus respuestas `200` y `503`

### Requirement: Interfaz navegable

La API SHALL servir en `GET /api/docs` una interfaz web para explorar la especificación.

#### Scenario: Interfaz disponible

- **WHEN** se consulta `GET /api/docs`
- **THEN** la respuesta es una página HTML que carga la interfaz de documentación
