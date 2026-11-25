# Design

## Context

`apps/api` ya tiene `buildApp({ db, logger, rateLimit })`, el manejador central de errores, el rate limit global de `@fastify/rate-limit`, `readConfig` con Zod y el seed con un cliente por empresa y un administrador, todos con UUID fijos. D4 define el login simulado, D12 el rechazo de usuarios de empresas dadas de baja (`COMPANY_INACTIVE`) y D17 los detalles de la sesión (cookie, HS256, 8 horas, secreto obligatorio, `AUTH_MODE`). Este documento resuelve cómo se arma.

## Goals / Non-Goals

**Goals:**

- Un único punto que verifica la sesión, reutilizable por el hook global del change 5.
- Que el login de demostración sea reemplazable por un proveedor de identidad sin tocar la sesión.

**Non-Goals:**

- Denegado por defecto, roles y verificación de usuario y empresa activos en todas las rutas (change 5). En este change solo `/auth/me` y `/auth/logout` exigen sesión.
- Renovación del token antes de su vencimiento.
- Revocación de tokens (D12 la resuelve verificando la empresa en cada request, en el change 5).

## Decisions

### 1. `@fastify/jwt` y `@fastify/cookie`

`@fastify/jwt` (10.x, sobre `fast-jwt`) firma y verifica; `@fastify/cookie` (11.x) parsea y establece cookies. Ambos son plugins oficiales de Fastify.

- `sign: { algorithm: 'HS256', expiresIn: '8h' }` y `verify: { algorithms: ['HS256'] }`: el algoritmo queda fijado en la verificación, lo que rechaza `alg: none` y tokens con otro algoritmo (D17).
- **Solo cookie:** `@fastify/jwt` busca el token en el header `Authorization` si existe, aunque esté configurada la cookie. Se define `verify.extractToken` para leer únicamente `request.cookies.session`. Así un token robado no puede usarse desde un header, y el contrato es uno solo.
- **Alternativa descartada:** `jsonwebtoken` a mano. Funciona, pero obliga a escribir la extracción, la verificación y los errores que el plugin ya resuelve.

### 2. Payload y `request.user`

El token lleva `{ sub: userId, companyId: string | null, role: 'client' | 'admin' }`. Se declara con *declaration merging* de `FastifyJWT` para que `request.user` quede tipado. `companyId` viene siempre del token, nunca del request (D4).

### 3. Verificación de sesión: `authenticate`

`shared/http/authenticate.ts` exporta un `preHandler` que llama a `request.jwtVerify()`. Cualquier error de `@fastify/jwt` (códigos `FST_JWT_*`, todos con estado `401`) se traduce en el manejador central a `401 UNAUTHENTICATED`, con un mensaje genérico que no revela el motivo (vencido, firma inválida, ausente). El change 5 lo convierte en un hook global.

### 4. Cookie

Nombre `session`, `httpOnly`, `secure`, `sameSite: 'strict'`, `path: '/'`, `maxAge` de 8 horas (igual que el token). El logout la elimina con `clearCookie('session', { path: '/' })`.

- `Secure` funciona en desarrollo porque los navegadores consideran confiables `localhost` y `127.0.0.1`, aun por HTTP. Si el frontend se sirviera desde otra IP de la red por HTTP, la cookie no se enviaría; no es un caso de este proyecto.
- No se firma la cookie con `@fastify/cookie` (`signed: false`): el JWT ya está firmado.

### 5. `AUTH_MODE` y registro condicional

`readConfig` agrega `authMode: 'demo' | 'disabled'` (`AUTH_MODE=demo` habilita; sin definir o cualquier otro valor válido, `disabled`) y `jwtSecret` (obligatorio, mínimo 32 caracteres). Con `disabled`, las rutas `demo-users` y `login` no se registran, por lo que el manejador de rutas inexistentes responde `404 NOT_FOUND` (D17). `me` y `logout` se registran siempre: sirven igual con cualquier forma de login futura.

- **Supuesto:** el valor por defecto es `disabled`, para que un despliegue sin configurar no exponga el login sin contraseña. `.env.example` documenta `AUTH_MODE=demo` para la demo.

### 6. Módulo `auth`

```
modules/auth/
  auth.routes.ts       → demo-users, login, me, logout (registro condicional)
  auth.queries.ts      → findActiveDemoUsers(db), findUserWithCompany(db, id)
  auth.schemas.ts      → schemas Zod de request y respuesta
```

Es un módulo de lectura (D10): consultas Kysely directas, sin puertos ni adaptadores. Los schemas de respuesta del usuario (`sessionUserSchema`) van a `packages/shared`, porque los usa el frontend.

### 7. Reglas de login

1. Buscar el usuario por `userId` junto con su empresa.
2. Si no existe → `401 UNAUTHENTICATED`. **Supuesto:** `401` y no `404`, porque es un intento de identificación fallido y no la búsqueda de un recurso.
3. Si es cliente y su empresa tiene `deleted_at` → `401 COMPANY_INACTIVE` (D12).
4. Firmar el token, establecer la cookie y responder `200` con el usuario.

`/auth/me` repite los pasos 1 a 3 con el `sub` del token, para no devolver datos de un usuario o empresa que ya no son válidos.

Los errores de dominio de auth se lanzan como `AppError(statusCode, code, message)` desde `shared/http/api-error.ts`, y el manejador central los traduce. Es la extensión del manejador prevista en el design del change 3.

### 8. Rate limit del login

`config: { rateLimit: { max: 10, timeWindow: 60_000 } }` en la ruta, sobre el plugin global ya registrado. El máximo se inyecta en `buildApp` para los tests.

### 9. Opciones de `buildApp` y helper de tests

`buildApp` recibe `auth: { jwtSecret, mode }`. No hay secreto por defecto, así que todos los tests que construyen la app deben pasarlo. Se agrega `test/http/app.ts` con `buildTestApp(overrides)`, que completa `db`, `auth` y el resto con valores de test, y los tests HTTP existentes pasan a usarlo. Solo cambia cómo construyen la app; sus aserciones no cambian.

## Risks / Trade-offs

- [Login sin contraseña] → Es un mecanismo de demostración documentado (D4, D17), deshabilitado por defecto con `AUTH_MODE`.
- [Token válido 8 horas sin revocación] → El change 5 verifica en cada request que el usuario y su empresa sigan activos.
- [Cookie `Secure` por HTTP] → Ver decisión 4; funciona en `localhost` y `127.0.0.1`.
- [`readConfig` exige `JWT_SECRET`] → Los tests de configuración existentes deben incluirlo. El cambio de requisito está en la spec `session` ("Secreto obligatorio").

## Migration Plan

El desarrollador agrega a `.env` un `JWT_SECRET` aleatorio (por ejemplo, `openssl rand -base64 48`) y `AUTH_MODE=demo`, y a `.env.example` ambas variables con un valor de ejemplo marcado como no apto para producción. Sin migraciones de base.
