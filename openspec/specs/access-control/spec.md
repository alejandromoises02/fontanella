# access-control Specification

## Purpose

Garantiza que ningún endpoint quede expuesto por omisión: cada ruta declara quién puede usarla, la sesión se exige por defecto, se verifica en cada solicitud que el usuario y su empresa sigan activos, y las funciones de administración quedan reservadas al administrador.

## Requirements

### Requirement: Nivel de acceso declarado

Cada ruta de la API SHALL declarar su nivel de acceso: `public`, `authenticated`, `client` o `admin`. La aplicación SHALL NOT iniciar si una ruta no lo declara. Las rutas de la documentación (`/api/docs`) SHALL ser `public`.

#### Scenario: Todas las rutas declaradas

- **WHEN** se construye la aplicación
- **THEN** cada ruta registrada tiene un nivel de acceso `public`, `authenticated`, `client` o `admin`

#### Scenario: Ruta sin nivel de acceso

- **WHEN** se registra una ruta sin nivel de acceso
- **THEN** la aplicación no inicia y el error menciona el método y la ruta

#### Scenario: Niveles de las rutas existentes

- **WHEN** se construye la aplicación con el login de demostración habilitado
- **THEN** `GET /api/v1/health`, `GET /api/v1/auth/demo-users`, `POST /api/v1/auth/login` y las rutas de `/api/docs` son `public`
- **AND** `GET /api/v1/auth/me` y `POST /api/v1/auth/logout` son `authenticated`
- **AND** `POST /api/v1/bookings` es `client`

### Requirement: Sesión obligatoria por defecto

Toda ruta `authenticated`, `client` o `admin` SHALL exigir una sesión válida antes de validar el request. Sin sesión válida SHALL responder `401` con código `UNAUTHENTICATED`.

#### Scenario: Ruta protegida sin sesión

- **WHEN** se llama a una ruta `authenticated` sin cookie de sesión
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

#### Scenario: Sesión antes que validación

- **WHEN** se llama sin sesión a una ruta `authenticated` con un body inválido
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`, no `400`

#### Scenario: Ruta pública sin sesión

- **WHEN** se llama a una ruta `public` sin cookie de sesión
- **THEN** la ruta responde normalmente

### Requirement: Usuario y empresa activos en cada request

En cada request a una ruta `authenticated`, `client` o `admin`, la API SHALL verificar en la base que el usuario de la sesión exista y que su empresa siga activa, y SHALL usar el rol y la empresa leídos de la base. Si el usuario no existe SHALL responder `401 UNAUTHENTICATED`; si su empresa fue dada de baja, `401 COMPANY_INACTIVE`.

#### Scenario: Empresa dada de baja con sesión vigente

- **WHEN** un cliente inició sesión, luego su empresa fue dada de baja y llama a una ruta `authenticated`
- **THEN** la respuesta es `401` con código `COMPANY_INACTIVE`

#### Scenario: Usuario inexistente con token válido

- **WHEN** se llama a una ruta `authenticated` con un token válido de un usuario que no existe en la base
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

### Requirement: Rutas de administración

Una ruta `admin` SHALL responder `403` con código `FORBIDDEN` a un usuario con rol `client`, y SHALL atender a un usuario con rol `admin`.

#### Scenario: Cliente en una ruta de administración

- **WHEN** un cliente con sesión llama a una ruta `admin`
- **THEN** la respuesta es `403` con código `FORBIDDEN`

#### Scenario: Administrador en una ruta de administración

- **WHEN** el administrador con sesión llama a una ruta `admin`
- **THEN** la ruta responde normalmente

#### Scenario: Sin sesión en una ruta de administración

- **WHEN** se llama a una ruta `admin` sin cookie de sesión
- **THEN** la respuesta es `401` con código `UNAUTHENTICATED`

### Requirement: Rutas de cliente

Una ruta `client` SHALL responder `403` con código `FORBIDDEN` a un usuario con rol `admin`, y SHALL atender a un usuario con rol `client`. Sin sesión SHALL responder `401 UNAUTHENTICATED`.

#### Scenario: Administrador en una ruta de cliente

- **WHEN** el administrador con sesión llama a una ruta `client`
- **THEN** la respuesta es `403` con código `FORBIDDEN`

#### Scenario: Cliente en una ruta de cliente

- **WHEN** un cliente con sesión llama a una ruta `client`
- **THEN** la ruta responde normalmente
