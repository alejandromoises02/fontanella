# demo-login Specification

## Purpose

Permite entrar al sistema eligiendo un usuario de demostración, sin contraseña, para probar los flujos de cliente y administrador. No es un mecanismo seguro de identificación y solo existe cuando la configuración lo habilita.

## Requirements

### Requirement: Usuarios disponibles para el login

Con el login de demostración habilitado, `GET /api/v1/auth/demo-users` SHALL ser público y SHALL devolver los usuarios de empresas activas y los administradores, con su identificador, nombre, rol y empresa (identificador y nombre, o `null` para el administrador). SHALL NOT incluir usuarios de empresas dadas de baja ni el email.

#### Scenario: Usuarios del seed

- **WHEN** se consulta `GET /api/v1/auth/demo-users` sobre la base con el seed
- **THEN** la respuesta es `200` con un usuario por cada empresa activa y el administrador
- **AND** cada usuario incluye `id`, `name`, `role` y `company`

#### Scenario: Empresa dada de baja

- **WHEN** una empresa fue dada de baja y se consulta `GET /api/v1/auth/demo-users`
- **THEN** la respuesta no incluye a los usuarios de esa empresa

### Requirement: Inicio de sesión de demostración

Con el login de demostración habilitado, `POST /api/v1/auth/login` con `{ "userId" }` SHALL iniciar la sesión de ese usuario (ver capability `session`) y SHALL devolver `200` con el usuario. Un `userId` inexistente SHALL recibir `401` con código `UNAUTHENTICATED`; un usuario de una empresa dada de baja SHALL recibir `401` con código `COMPANY_INACTIVE`. Un body con campos distintos de `userId` SHALL recibir `400`.

#### Scenario: Login de un cliente

- **WHEN** se envía `POST /api/v1/auth/login` con el `userId` de un cliente de una empresa activa
- **THEN** la respuesta es `200` con el usuario, su rol `client` y su empresa
- **AND** la respuesta establece la cookie de sesión

#### Scenario: Usuario inexistente

- **WHEN** se envía `POST /api/v1/auth/login` con un `userId` que no existe
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`
- **AND** no se establece la cookie de sesión

#### Scenario: Empresa dada de baja

- **WHEN** se envía `POST /api/v1/auth/login` con el `userId` de un usuario de una empresa dada de baja
- **THEN** la respuesta es `401` con código `COMPANY_INACTIVE`

#### Scenario: Campo adicional en el body

- **WHEN** se envía `POST /api/v1/auth/login` con `{ "userId", "role": "admin" }`
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

### Requirement: Límite de intentos de login

`POST /api/v1/auth/login` SHALL tener un límite de solicitudes por IP más estricto que el general (por defecto 10 por minuto), con la misma respuesta `429 RATE_LIMITED`.

#### Scenario: Demasiados intentos

- **WHEN** un cliente supera el límite de solicitudes de login de la ventana
- **THEN** la siguiente solicitud de login recibe `429` con código `RATE_LIMITED`

### Requirement: Login de demostración solo habilitado por configuración

Los endpoints `GET /api/v1/auth/demo-users` y `POST /api/v1/auth/login` SHALL existir solo cuando `AUTH_MODE` vale `demo`. En cualquier otro caso, incluido `AUTH_MODE` sin definir, SHALL responder `404` con código `NOT_FOUND`.

#### Scenario: AUTH_MODE distinto de demo

- **WHEN** la API se inicia sin `AUTH_MODE=demo` y se envía `POST /api/v1/auth/login`
- **THEN** la respuesta es `404` con código `NOT_FOUND`

#### Scenario: Selector deshabilitado

- **WHEN** la API se inicia sin `AUTH_MODE=demo` y se consulta `GET /api/v1/auth/demo-users`
- **THEN** la respuesta es `404` con código `NOT_FOUND`
