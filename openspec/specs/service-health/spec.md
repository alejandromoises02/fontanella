# service-health Specification

## Purpose

Permite saber si la API está en funcionamiento y puede atender solicitudes, para verificaciones manuales y para el healthcheck del despliegue con Docker.

## Requirements

### Requirement: Estado del servicio

`GET /api/v1/health` SHALL ser público y SHALL verificar la conexión a la base. Si la base responde, SHALL devolver `200` con `{ "status": "ok", "database": "ok" }`. Si la base no responde, SHALL devolver `503` con `{ "status": "error", "database": "unavailable" }`, sin exponer el error de conexión.

#### Scenario: Servicio y base disponibles

- **WHEN** se consulta `GET /api/v1/health` con la base disponible
- **THEN** la respuesta es `200` con `{ "status": "ok", "database": "ok" }`

#### Scenario: Base no disponible

- **WHEN** se consulta `GET /api/v1/health` sin conexión a la base
- **THEN** la respuesta es `503` con `{ "status": "error", "database": "unavailable" }`
- **AND** el cuerpo no incluye el detalle del error de conexión
