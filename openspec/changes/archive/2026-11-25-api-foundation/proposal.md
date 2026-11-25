# Proposal

## Why

Todos los endpoints del sistema (sesión, reservas, administración, métricas) necesitan la misma base: un servidor HTTP, un formato de error que el frontend pueda traducir, validación de entrada y las protecciones de servicio de D17. Construirla una vez, antes del primer endpoint de negocio, evita que cada change resuelva estos temas a su manera y deja el contrato de errores estable para el frontend.

## What Changes

- Aplicación Fastify en `apps/api` armada en una función que recibe sus dependencias (conexión a la base, configuración), con un punto de entrada que lee el entorno y levanta el servidor (D8, D10).
- Nuevo paquete `packages/shared` con los códigos de error y el schema Zod del formato de error, compartidos con el frontend (D9).
- Formato de error único de D17 (`code`, `message`, `details`, `requestId`) para validación, rutas inexistentes, body demasiado grande, rate limit y errores internos.
- Validación de entrada con schemas Zod a través del type provider de Fastify.
- Endpoint `GET /api/v1/health` que informa el estado del servicio y de la base.
- Headers de seguridad con `@fastify/helmet`, rate limiting con `@fastify/rate-limit` y límite de body de 100 KB (D17).
- Logs estructurados con cookies y headers de autorización redactados (D17).
- Documentación OpenAPI generada desde los schemas, con interfaz en `/api/docs` (D18).
- Script para levantar la API en desarrollo desde la raíz.

## Capabilities

### New Capabilities

- `api-errors`: formato único de las respuestas de error, identificador de request y comportamiento ante validación fallida, rutas inexistentes, body demasiado grande y errores internos.
- `service-health`: estado del servicio y de su conexión a la base.
- `api-protection`: headers de seguridad, rate limiting y redacción de datos sensibles en los logs.
- `api-documentation`: especificación OpenAPI y su interfaz navegable.

### Modified Capabilities

Ninguna.

## Impact

- **Código nuevo:** `apps/api/src/app.ts`, `apps/api/src/server.ts`, configuración, manejo de errores, ruta de health; paquete `packages/shared`.
- **Dependencias nuevas en `apps/api`:** `fastify`, `@fastify/type-provider-zod`, `zod`, `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/swagger`, `@fastify/swagger-ui`. En `packages/shared`: `zod`.
- **Variables de entorno nuevas (opcionales, con valor por defecto):** `PORT`, `HOST`, `LOG_LEVEL`. El desarrollador las agrega a `.env.example`.
- **Raíz:** script `dev:api`.
- **Fuera de alcance:** sesión y JWT (change 4), control de acceso y roles (change 5), códigos de error de dominio y de autenticación (se agregan en el change que los usa), límites de rate más estrictos en login y creación de reservas (changes 4 y 7), `trustProxy` detrás de Nginx (change 20).
