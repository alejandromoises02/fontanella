# Proposal

## Why

Hoy cada ruta decide por su cuenta si exige sesión: basta con olvidar un `preHandler` para exponer un endpoint. Antes de agregar los endpoints de reservas y administración (changes 7 a 14), el acceso tiene que ser denegado por defecto, el rol de administrador tiene que protegerse en un único punto y un token emitido antes de la baja de una empresa tiene que dejar de servir (D12, D17).

## What Changes

- Cada ruta declara su nivel de acceso: `public`, `authenticated` o `admin`. La aplicación no inicia si una ruta propia no lo declara.
- Un hook global exige sesión válida en toda ruta que no sea `public`, antes de validar el request.
- En cada request autenticado se verifica en la base que el usuario exista y que su empresa siga activa; el usuario resultante queda disponible para la ruta.
- Las rutas `admin` responden `403 FORBIDDEN` a un cliente.
- `/auth/me` y `/auth/logout` pasan a usar el control global en lugar de su verificación propia.
- Nuevo código de error `FORBIDDEN`.

## Capabilities

### New Capabilities

- `access-control`: nivel de acceso de cada ruta, sesión obligatoria por defecto, verificación de usuario y empresa activos en cada request y restricción de rutas de administración.

### Modified Capabilities

Ninguna. El comportamiento de `session` (`/auth/me`, `/auth/logout`) no cambia; solo cambia dónde se verifica.

## Impact

- **Código:** `apps/api/src/shared/http` (control de acceso), `app.ts`, rutas de `auth` y `health`, `packages/shared` (código `FORBIDDEN`).
- **Rendimiento:** una consulta a la base por request autenticado (usuario con su empresa, por clave primaria).
- **Fuera de alcance:** rutas de administración reales (changes 10 a 14); el aislamiento entre empresas en los repositorios (changes 7 a 9).
