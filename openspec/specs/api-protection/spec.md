# api-protection Specification

## Purpose

Protege el servicio y a sus usuarios con headers de seguridad, límites de uso por cliente y logs que no exponen credenciales.

## Requirements

### Requirement: Headers de seguridad

Toda respuesta de la API SHALL incluir los headers de seguridad estándar, entre ellos `Content-Security-Policy`, `X-Content-Type-Options: nosniff` y `X-Frame-Options`, y SHALL NOT incluir `X-Powered-By`.

#### Scenario: Headers presentes

- **WHEN** se consulta `GET /api/v1/health`
- **THEN** la respuesta incluye `Content-Security-Policy`, `X-Content-Type-Options: nosniff` y `X-Frame-Options`
- **AND** no incluye `X-Powered-By`

### Requirement: Límite de solicitudes por cliente

La API SHALL limitar la cantidad de solicitudes por dirección IP en una ventana de tiempo configurable (por defecto 100 por minuto). Al superar el límite SHALL responder `429` con código `RATE_LIMITED` en el formato único de error y con el header `Retry-After`.

#### Scenario: Límite superado

- **WHEN** un cliente supera el límite de solicitudes de la ventana
- **THEN** la siguiente respuesta es `429` con código `RATE_LIMITED`
- **AND** incluye el header `Retry-After`

#### Scenario: Dentro del límite

- **WHEN** un cliente envía menos solicitudes que el límite
- **THEN** las solicitudes se atienden normalmente

### Requirement: Logs sin credenciales

Los logs de requests SHALL NOT contener los valores de los headers `cookie` y `authorization` ni del header de respuesta `set-cookie`; SHALL reemplazarlos por un marcador de redacción.

#### Scenario: Cookie redactada

- **WHEN** se envía un request con el header `cookie: session=secret-token`
- **THEN** el log del request no contiene `secret-token`
