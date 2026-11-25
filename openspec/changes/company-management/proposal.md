# Proposal

## Why

El administrador necesita incorporar empresas clientes nuevas y dar de baja las que dejan de serlo (D12). La baja tiene que liberar las salas que esa empresa tenía reservadas a futuro sin perder su historial, y hacerlo de forma atómica para que ninguna reserva futura confirmada sobreviva a la baja, ni siquiera una creada mientras el administrador confirmaba.

## What Changes

- `GET /api/v1/admin/companies`: listado de las empresas activas.
- `POST /api/v1/admin/companies` con `{ name }`: alta de una empresa. En la misma transacción se crea un **usuario demo** de esa empresa para que aparezca de inmediato en el selector de login (D4, D12). Es un mock del login simulado: en producción el alta de usuarios correspondería a un proveedor de identidad o a una gestión de usuarios, fuera de alcance.
- Un nombre que ya usa otra empresa activa, sin distinguir mayúsculas, responde `409 COMPANY_NAME_TAKEN`.
- `GET /api/v1/admin/companies/:id/deletion-preview`: cantidad y detalle de las reservas futuras que se cancelarían.
- `DELETE /api/v1/admin/companies/:id`: en una transacción, cancela todas las reservas futuras confirmadas de la empresa con el motivo `Baja del cliente` y registra la baja. Una empresa inexistente o ya dada de baja responde `404 COMPANY_NOT_FOUND`.
- La creación de reservas pasa a verificar, dentro de la misma sentencia del insert, que la empresa siga activa: una reserva que compite con la baja se cancela o se rechaza con `401 COMPANY_INACTIVE`, nunca queda confirmada.

## Capabilities

### New Capabilities

- `company-management`: alta, listado, vista previa de la baja y baja de empresas clientes por parte del administrador.

### Modified Capabilities

- `booking-creation`: una reserva no se crea si la empresa fue dada de baja, aunque la baja ocurra durante la solicitud.

## Impact

- **Código:** módulo nuevo `modules/companies` (repositorio Kysely con la transacción de baja y rutas `/admin/companies`), insert condicionado en `KyselyBookingRepository.create`, códigos `COMPANY_NAME_TAKEN` y `COMPANY_NOT_FOUND` y schemas en `packages/shared`.
- **Sin cambios de esquema:** `companies.deleted_at`, el índice único de nombres activos y `bookings.cancellation_reason` ya existen (changes 1 y 2).
- **Ya cubierto por specs existentes:** las sesiones de una empresa dada de baja reciben `401 COMPANY_INACTIVE` (`access-control`) y sus usuarios dejan de aparecer en el login (`demo-login`).
- **Fuera de alcance:** edición o reactivación de empresas, gestión de usuarios y notificaciones a la empresa dada de baja.
