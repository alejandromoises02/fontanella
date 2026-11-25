# session Specification

## Purpose

Mantiene la identidad del usuario entre solicitudes con un token firmado en una cookie, de forma que el servidor sepa siempre quién solicita y a qué empresa pertenece sin confiar en datos enviados por el cliente.

## Requirements

### Requirement: Cookie de sesión segura

Al iniciar sesión, la API SHALL establecer una cookie de sesión `httpOnly`, `Secure`, `SameSite=Strict`, con `Path=/` y una duración de 8 horas, cuyo valor es un token firmado con el identificador del usuario, el de su empresa y su rol.

#### Scenario: Atributos de la cookie

- **WHEN** un usuario inicia sesión
- **THEN** el header `set-cookie` incluye `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/` y `Max-Age=28800`

### Requirement: Usuario de la sesión actual

`GET /api/v1/auth/me` SHALL devolver `200` con el identificador, nombre, rol y empresa del usuario de la sesión, leídos de la base. Sin sesión válida SHALL responder `401` con código `UNAUTHENTICATED`. Si el usuario ya no existe SHALL responder `401` con código `UNAUTHENTICATED`, y si su empresa fue dada de baja, `401` con código `COMPANY_INACTIVE`.

#### Scenario: Sesión válida

- **WHEN** un usuario con sesión consulta `GET /api/v1/auth/me`
- **THEN** la respuesta es `200` con su `id`, `name`, `role` y `company`

#### Scenario: Sin sesión

- **WHEN** se consulta `GET /api/v1/auth/me` sin cookie de sesión
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

#### Scenario: Empresa dada de baja después del login

- **WHEN** un usuario inició sesión y luego su empresa fue dada de baja
- **THEN** `GET /api/v1/auth/me` responde `401` con código `COMPANY_INACTIVE`

### Requirement: Token verificado

La API SHALL aceptar solo tokens firmados con su secreto, con el algoritmo HS256 y no vencidos, y SHALL leerlos únicamente de la cookie de sesión. Cualquier otro token SHALL recibir `401` con código `UNAUTHENTICATED`.

#### Scenario: Firma inválida

- **WHEN** se envía una cookie de sesión con un token firmado con otro secreto
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

#### Scenario: Token vencido

- **WHEN** se envía una cookie de sesión con un token vencido
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

#### Scenario: Token sin firma

- **WHEN** se envía una cookie de sesión con un token con `alg: none`
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

#### Scenario: Token en el header Authorization

- **WHEN** se envía un token válido en el header `Authorization: Bearer` y sin cookie de sesión
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

### Requirement: Cierre de sesión

`POST /api/v1/auth/logout` SHALL requerir una sesión válida, SHALL eliminar la cookie de sesión y SHALL responder `204`.

#### Scenario: Logout

- **WHEN** un usuario con sesión envía `POST /api/v1/auth/logout`
- **THEN** la respuesta es `204`
- **AND** el header `set-cookie` vacía la cookie de sesión con una expiración en el pasado

#### Scenario: Logout sin sesión

- **WHEN** se envía `POST /api/v1/auth/logout` sin cookie de sesión
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

### Requirement: Secreto obligatorio

La API SHALL NOT iniciar si `JWT_SECRET` no está definido o tiene menos de 32 caracteres, y SHALL informar el motivo.

#### Scenario: Secreto ausente

- **WHEN** la configuración se lee sin `JWT_SECRET`
- **THEN** la lectura falla con un mensaje que menciona `JWT_SECRET`

#### Scenario: Secreto corto

- **WHEN** la configuración se lee con un `JWT_SECRET` de menos de 32 caracteres
- **THEN** la lectura falla con un mensaje que menciona `JWT_SECRET`
