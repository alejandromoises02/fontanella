# Design

## Context

`apps/api` tiene hoy la conexión Kysely (`createDatabase`), el runner de migraciones, el seed y el harness de Testcontainers; no tiene servidor HTTP. No existe `packages/`, aunque el workspace ya lo declara. El TypeScript del monorepo es estricto, con `module: NodeNext` en `apps/api`, y los scripts se ejecutan con `tsx`. D8 (Fastify), D9 (paquete compartido con Zod), D10 (estructura) y D17 (seguridad, formato de error) fijan el qué; este documento define cómo se arma la base.

## Goals / Non-Goals

**Goals:**

- Una aplicación que se construye con sus dependencias inyectadas, testeable con `app.inject()` sin abrir puertos.
- Un único punto que traduce cualquier error a la respuesta de D17, extensible por los changes siguientes (errores de dominio y de autenticación).
- Que las rutas futuras solo declaren su schema Zod para quedar validadas, tipadas y documentadas.

**Non-Goals:**

- Autenticación, cookies o roles (changes 4 y 5).
- Build de producción y Docker (change 20).
- Catálogo completo de códigos de error: cada change agrega los suyos.

## Decisions

### 1. Estructura

```
packages/shared/
  package.json             → @fontanella/shared, ESM, exports a src/index.ts
  src/errors.ts            → ERROR_CODES y errorResponseSchema (Zod)
  src/index.ts
apps/api/src/
  app.ts                   → buildApp(deps): FastifyInstance
  server.ts                → composition root: lee config, crea db, buildApp, listen, cierre ordenado
  shared/config.ts         → readConfig(env)
  shared/http/
    error-handler.ts       → setErrorHandler y setNotFoundHandler
    api-error.ts           → sendError(reply, status, code, message, details)
    security.ts            → helmet y rate limit
    docs.ts                → swagger y swagger-ui
  modules/health/
    health.routes.ts       → GET /api/v1/health
```

Sigue D10: lo transversal en `shared/`, cada funcionalidad en `modules/`. `health` es un módulo de lectura sin capas extra.

### 2. `packages/shared` sin paso de build

El paquete exporta su código TypeScript directamente (`"exports": { ".": "./src/index.ts" }`). `tsx`, Vitest y Vite lo transforman al importarlo, y `tsc` lo resuelve por `exports`.

- **Por qué:** evita un build y un modo *watch* extra en desarrollo para un paquete de schemas y constantes.
- **Alternativa descartada:** compilar a `dist/` con `tsc`. Es la opción para publicar en npm; acá el paquete es interno.
- **Riesgo:** el runtime de producción debe transformar TypeScript. Se resuelve en el change 20 (ejecutar con `tsx` o agregar el build allí). Se verifica en la tarea 1.1 que `tsc`, Vitest y `tsx` resuelven el import.

### 3. `@fastify/type-provider-zod` en lugar de `fastify-type-provider-zod`

D9 nombra `fastify-type-provider-zod`. El proyecto pasó a la organización de Fastify como `@fastify/type-provider-zod` (1.0.3, peers `fastify ^5.5`, `zod >=4.2`, `@fastify/swagger >=9.5.1`), y su documentación usa el paquete con scope. Se usa el oficial. Se actualiza la mención en D9.

### 4. `buildApp(deps)` con dependencias inyectadas

`buildApp({ db, config, logger })` registra plugins, manejadores de error y rutas, y devuelve la instancia sin escuchar. `server.ts` es el composition root (D10): lee la configuración, crea la conexión, llama a `buildApp`, escucha y ante `SIGTERM`/`SIGINT` cierra la app y la conexión.

- **Por qué:** los tests construyen la app con la base de Testcontainers, sin logger o con un destino de log capturable, y con límites de rate pequeños.
- **Alternativa descartada:** un módulo que crea la app al importarse. Impide inyectar dependencias y obliga a variables de entorno en los tests.

### 5. Manejo de errores centralizado

Un solo `setErrorHandler` resuelve, en orden:

| Origen | Respuesta |
|---|---|
| Validación del type provider (`hasZodFastifySchemaValidationErrors`) | `400 VALIDATION_ERROR`, `details.issues: [{ location, path, message }]` |
| JSON mal formado (`FST_ERR_CTP_INVALID_JSON_BODY`, `FST_ERR_CTP_EMPTY_JSON_BODY`) | `400 VALIDATION_ERROR` |
| Body demasiado grande (`FST_ERR_CTP_BODY_TOO_LARGE`) | `413 PAYLOAD_TOO_LARGE` |
| Rate limit (`statusCode: 429`) | `429 RATE_LIMITED` |
| Cualquier otro | `500 INTERNAL_ERROR`, mensaje genérico; el error completo va al log |

`setNotFoundHandler` responde `404 NOT_FOUND`. Los changes siguientes agregan su traducción en este manejador (por ejemplo, errores de dominio → `409`/`422`, `23P01` → `ROOM_NOT_AVAILABLE`).

- `location` sale de `err.validationContext` (`body`, `querystring`, `params`) y `path` se arma uniendo la ruta del issue de Zod con puntos.
- **Alternativa descartada:** dejar el formato por defecto de Fastify (`{ statusCode, error, message }`). No cumple D17 y obliga al frontend a interpretar textos.

### 6. Códigos y formato en `packages/shared`

`ERROR_CODES` es un objeto `as const` con `VALIDATION_ERROR`, `NOT_FOUND`, `PAYLOAD_TOO_LARGE`, `RATE_LIMITED` e `INTERNAL_ERROR`. `errorResponseSchema` (Zod) describe el cuerpo y se usa como schema de respuesta en la documentación. `NOT_FOUND`, `PAYLOAD_TOO_LARGE` e `INTERNAL_ERROR` no están en D11/D17: son supuestos de este change para cubrir respuestas que D17 no nombró.

### 7. Identificador de request

`genReqId` devuelve `crypto.randomUUID()` y un hook `onRequest` lo escribe en el header `x-request-id`. El valor enviado por el cliente se ignora (`requestIdHeader: false`) para que no se pueda inyectar en los logs. Pino incluye `reqId` en cada línea.

### 8. Protección del servicio

- `bodyLimit: 102400` en la instancia de Fastify.
- `@fastify/helmet` global con la CSP por defecto, salvo `style-src 'self'`: el valor por defecto de helmet permite estilos inline (`'unsafe-inline'`), que una API JSON no necesita. `@fastify/swagger-ui` se registra con `staticCSP: true`, que reemplaza la CSP en sus rutas, y `transformStaticCSP` agrega `'unsafe-inline'` a su `style-src`, porque el bundle de Swagger UI aplica estilos inline (detectado en la verificación en el navegador, tarea 3.4). La relajación queda acotada a `/api/docs`.
- `@fastify/rate-limit` global, clave por IP, `max` y `timeWindow` desde la configuración (por defecto 100 por minuto). Al superar el límite, el plugin agrega `retry-after` y lanza un error con `statusCode: 429`, que el manejador central traduce a `RATE_LIMITED`; no hace falta un `errorResponseBuilder` propio. Los changes 4 y 7 agregan límites por ruta.
- Los plugins se registran sobre la instancia raíz (no dentro de un `register` propio), porque un contexto encapsulado limitaría sus hooks a ese contexto y no alcanzarían a las rutas.
- `x-powered-by`: Fastify no lo envía; el test lo confirma.

### 9. Logs

Pino con `redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]']` y un serializador de request que incluye los headers, para que la redacción tenga qué ocultar. En tests, el logger escribe a un stream en memoria cuando el escenario lo necesita.

### 10. Health

`GET /api/v1/health` ejecuta `select 1` con la conexión inyectada. Ante cualquier error responde `503` y registra el error en el log. El schema de respuesta declara `200` y `503` para la documentación.

### 11. Configuración

`readConfig(env)` devuelve `{ databaseUrl, host, port, logLevel, rateLimit: { max, timeWindow } }`. `DATABASE_URL` es obligatoria (reutiliza `readDatabaseUrl`); `HOST` por defecto `127.0.0.1` (no expone la API en la red local sin pedirlo; Docker lo configura en el change 20), `PORT` por defecto `3000`, `LOG_LEVEL` por defecto `info`. Los valores inválidos (por ejemplo, `PORT=abc`) detienen el inicio con un mensaje claro. Se valida con un schema Zod.

### 12. Tests de la base HTTP

Las rutas de negocio todavía no existen, así que los escenarios de validación, error interno y body grande se prueban registrando rutas de test sobre la app construida, antes de `ready()`. Esto prueba el manejador real, no una copia. Los tests de health usan la base de Testcontainers; el caso `503` usa una conexión a un puerto cerrado.

### 13. Errores del pool de conexiones

`pg.Pool` emite el evento `error` cuando la base cierra una conexión inactiva (por ejemplo, al reiniciarse). Sin un listener, Node detiene el proceso. `createDatabase(url, { onPoolError })` registra el listener; `server.ts` lo usa para registrar un `warn` en el log. El pool descarta la conexión rota y abre una nueva en la siguiente consulta. Se detectó en la verificación manual de la tarea 2.3.

## Risks / Trade-offs

- [`packages/shared` sin build] → Ver decisión 2; se resuelve en el change 20.
- [Estilos inline permitidos en `/api/docs`] → Acotado a la documentación; un estilo inline no ejecuta código y la API mantiene `style-src 'self'`.
- [Rate limit en memoria por instancia] → Suficiente con una sola instancia; con varias haría falta Redis.
- [Rate limit por IP detrás de Nginx] → Sin `trustProxy`, todas las solicitudes compartirían la IP del proxy. Se configura en el change 20.

## Migration Plan

Sin migraciones de base. Tras el merge, `pnpm dev:api` levanta la API en `http://127.0.0.1:3000`, con documentación en `/api/docs`.
