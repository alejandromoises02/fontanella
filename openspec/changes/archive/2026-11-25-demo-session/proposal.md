# Proposal

## Why

Para usar el sistema hay que saber quién hace cada solicitud y a qué empresa pertenece: de eso dependen el aislamiento entre empresas, los permisos del administrador y la auditoría de reservas. El enunciado no exige autenticación real, por lo que D4 adopta un login de demostración (elegir un usuario del seed), pero todo lo posterior a la identificación (sesión, firma y verificación del token) debe ser seguro (D17). Es requisito de todos los endpoints de negocio que siguen.

## What Changes

- `GET /api/v1/auth/demo-users`: usuarios disponibles para el selector de login (nombre, rol y empresa), solo los de empresas activas y el administrador.
- `POST /api/v1/auth/login` con `{ userId }`: emite un JWT firmado (HS256, 8 horas) con el usuario, su empresa y su rol, en una cookie `httpOnly`, `SameSite=Strict` y `Secure`.
- `GET /api/v1/auth/me`: usuario de la sesión actual.
- `POST /api/v1/auth/logout`: elimina la cookie de sesión.
- Los endpoints de login de demostración existen solo con `AUTH_MODE=demo`; en cualquier otro caso responden `404`.
- La API no inicia sin `JWT_SECRET` (mínimo 32 caracteres); no hay secreto por defecto.
- Límite de solicitudes más estricto en el login.
- Nuevos códigos de error `UNAUTHENTICATED` y `COMPANY_INACTIVE` (D12, D17).

## Capabilities

### New Capabilities

- `demo-login`: selector de usuarios de demostración, inicio de sesión sin contraseña y su habilitación por configuración.
- `session`: sesión basada en un token firmado en una cookie, su verificación, el usuario actual y el cierre de sesión.

### Modified Capabilities

Ninguna.

## Impact

- **Código nuevo:** módulo `apps/api/src/modules/auth`, verificación de sesión reutilizable en `shared/http`, códigos de error en `packages/shared`.
- **Dependencias nuevas en `apps/api`:** `@fastify/jwt` y `@fastify/cookie`.
- **Variables de entorno:** `JWT_SECRET` (obligatoria) y `AUTH_MODE` (opcional; el login de demostración solo se habilita con `demo`). El desarrollador las agrega a `.env` y `.env.example`.
- **Fuera de alcance:** denegado por defecto en todas las rutas, guard de roles y verificación de usuario y empresa activos en cada request (change 5); proveedor de identidad real.
