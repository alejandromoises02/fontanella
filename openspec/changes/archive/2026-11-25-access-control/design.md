# Design

## Context

Después del change 4, `/auth/me` y `/auth/logout` exigen sesión con un `preHandler` propio (`authenticate`), y `/auth/me` verifica usuario y empresa activos con `resolveActiveUser` (módulo `auth`). Las demás rutas son públicas porque nadie les puso un `preHandler`. D17 exige denegado por defecto, un guard de rol en `/admin/*`, verificación de usuario y empresa activos en cada request y un test que recorra todas las rutas. Verificado con Fastify 5: el hook `onRoute` recibe también las rutas `HEAD` automáticas con el mismo `config` que su `GET`, y las rutas de `@fastify/swagger-ui` no traen `config`.

## Goals / Non-Goals

**Goals:**

- Que olvidar declarar el acceso de una ruta sea un error al iniciar, no un endpoint expuesto.
- Un único lugar donde se resuelve quién hace el request, reutilizado por todos los módulos.

**Non-Goals:**

- Permisos más finos que el rol (por ejemplo, por empresa): el aislamiento entre empresas se aplica en los repositorios con el `companyId` del usuario (changes 7 a 9).
- Caché de la verificación de usuario y empresa.

## Decisions

### 1. Nivel de acceso en `config.access` de cada ruta

Cada ruta declara `config: { access: 'public' | 'authenticated' | 'admin' }`. Se extiende el tipo `FastifyContextConfig` para que TypeScript lo reconozca.

- **Alternativa descartada:** prefijos (`/admin/*` → admin, el resto autenticado). Es implícito: una ruta pública nueva fuera de la lista quedaría protegida o expuesta según dónde se registre, sin que nadie lo decida.
- **Alternativa descartada:** `preHandler` por ruta. Es lo que hay hoy y es justamente lo que se olvida.

### 2. Verificación al registrar con `onRoute`

Un hook `onRoute` registrado antes que cualquier ruta:

- Rutas bajo `/api/docs` sin `access` → se les asigna `public` (son de un plugin de terceros).
- Cualquier otra ruta sin `access` válido → lanza un error con el método y la URL, y la aplicación no inicia.

Esto cumple "denegado por defecto" con más fuerza que asumir `authenticated` en tiempo de ejecución: no existe una ruta sin decisión explícita. El test de D17 ("todas las rutas registradas declaran su nivel de acceso") recorre las rutas capturadas por el hook y verifica la tabla de niveles esperados.

### 3. Hook global `onRequest`

Un hook `onRequest` lee `request.routeOptions.config.access`:

1. `public` → continúa.
2. Si no, `request.jwtVerify()`; los errores se traducen a `401 UNAUTHENTICATED` (ya resuelto en el change 4).
3. Resuelve el usuario activo con `resolveSessionUser(userId)` y lo guarda en `request.sessionUser`.
4. `admin` y el usuario no es `admin` → `403 FORBIDDEN`.

Se usa `onRequest` y no `preHandler` para que una solicitud sin sesión reciba `401` antes de que se parsee y valide el body (spec: "Sesión antes que validación"). Las rutas inexistentes no pasan por el hook y siguen respondiendo `404 NOT_FOUND`.

### 4. Resolución del usuario inyectada

El hook vive en `shared/http/access-control.ts` y recibe `resolveSessionUser: (userId) => Promise<SessionUser>` como dependencia. `buildApp` la arma con `resolveActiveUser(db, userId)` del módulo `auth`. Así `shared` no depende de un módulo de negocio (D10).

### 5. Rol y empresa desde la base, no desde el token

`request.sessionUser` se arma con el usuario leído de la base. El token solo aporta el identificador. Si el rol o la empresa del usuario cambiaran, el token vigente no conservaría permisos viejos. Las rutas usan `request.sessionUser.company.id` como `companyId` (D4).

### 6. Migración de `auth` y `health`

- `health`, `demo-users`, `login` → `public`.
- `me`, `logout` → `authenticated`, sin `preHandler` propio; `me` devuelve `request.sessionUser`.
- `shared/http/authenticate.ts` se elimina: lo reemplaza el hook global.

### 7. Tests

Las rutas de administración aún no existen, así que los escenarios de `admin` se prueban registrando rutas de test con `config.access` sobre la app real (como en el change 3). El caso "usuario inexistente con token válido" firma un token con el secreto de test y un UUID que no está en la base.

## Risks / Trade-offs

- [Una consulta por request autenticado] → Por clave primaria con un `left join`; despreciable para el volumen del sistema. Si hiciera falta, una caché corta por usuario.
- [Excepción por prefijo para `/api/docs`] → Acotada a un plugin de terceros cuyas rutas no se pueden anotar; cualquier otra ruta sin `access` impide iniciar.

## Migration Plan

Sin migraciones de base ni variables nuevas.
