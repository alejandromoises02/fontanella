# Registro de decisiones — Challenge Fontanella SRL

Sistema de reservas de salas de reuniones multiempresa con métricas de uso.
Stack exigido: React + TypeScript (frontend), Node.js + TypeScript (backend).

Decisiones implementadas: qué se eligió, por qué, qué alternativas se descartaron y qué costo se asumió. Están organizadas en cuatro bloques: negocio (N), backend (B), frontend (F) y transversales (T).

---

## Puntos clave del problema

El análisis del enunciado identificó cuatro aspectos que orientan el resto de las decisiones:

1. **Concurrencia:** "una sala no pueda quedar reservada para dos reuniones con horarios superpuestos, incluso si diferentes clientes intentan reservarla simultáneamente". Es el problema técnico central: la garantía tiene que sostenerse aunque las solicitudes lleguen al mismo tiempo.
2. **Aislamiento entre empresas:** cada empresa gestiona su información sin acceder a la de otras, y el administrador necesita una visión global. Esto define el modelo de datos, la autenticación y cada consulta.
3. **Reglas de negocio abiertas:** el enunciado deja varias reglas sin definir a propósito. Cada una se identifica, se decide y se documenta como supuesto.
4. **Métricas para decisiones comerciales:** la administradora necesita entender el uso de sus salas y de cada cliente para ofrecer promociones y mejorar la ocupación.

---

## 1. Decisiones de negocio

### N1 — Reglas de las reservas

El enunciado deja estas reglas sin definir de forma intencional. Se adoptan las siguientes y se documentan como supuestos.

| Regla | Decisión | Motivo |
|---|---|---|
| Zona horaria | Las horas se muestran en hora de Argentina. Supuesto: todas las salas están en la misma zona. | La operación es local. |
| Intervalos | Semiabiertos `[inicio, fin)`: una reserva de 10:00 a 11:00 y otra de 11:00 a 12:00 no se superponen. | Permite reuniones consecutivas. |
| Granularidad | Bloques de 30 minutos. | Simplifica la elección de horario y el heatmap de métricas. |
| Duración | Mínimo 30 minutos, dentro del mismo día. Sin máximo por defecto: se puede reservar el día completo. | El enunciado menciona capacitaciones y eventos, que pueden ocupar una sala el día completo. |
| Horario de atención | Lunes a viernes de 08:00 a 20:00. Los feriados no se contemplan. | Define también las horas disponibles para la ocupación (N3). |
| Pasado y anticipación | No se reserva en el pasado; como máximo 90 días hacia adelante, por fecha local. Un inicio igual al momento actual no se considera pasado. | Evita datos inválidos y reservas especulativas. |
| Cancelación | Solo antes del inicio, tanto para el cliente como para el administrador. La reserva cancelada se conserva con su estado. | Una reserva que empezó se considera cumplida. La sala se libera de inmediato y la tasa de cancelación queda disponible para las métricas. |
| Capacidad | Cada sala muestra su capacidad como dato informativo; no se validan asistentes. | Ayuda a elegir sala sin agregar complejidad. |

**Orden de evaluación:** bloques de 30 minutos, duración, horario de atención, pasado y anticipación. Se informa solo la primera regla que falla.

**Decisiones comerciales con el mecanismo listo y desactivado:**
- **Duración máxima:** configurable con `BOOKING_MAX_DURATION_MINUTES` (múltiplo de 30; `0` es sin máximo). El tope es una decisión comercial del cliente, no una regla técnica.
- **Tiempo de preparación entre reservas:** configurable por sala con `buffer_minutes`, en 0 por defecto. Mejora el servicio en eventos y capacitaciones, pero es tiempo que no se puede vender: activarlo corresponde al cliente.

### N2 — Alcance del administrador

**Decisión:** el administrador tiene visión global, métricas, gestión básica de empresas clientes, bloqueos de salas y cancelación de reservas con motivo.

**Visión global:**
- Ve todas las reservas y los bloqueos de todas las empresas, con filtros por fecha, instalación, sala, empresa, estado y tipo.
- Cada registro muestra su estado: "Confirmada" si todavía no empezó, "Realizada" si ya empezó y "Cancelada".
- Ve quién creó y quién canceló cada registro.

**Alta de empresas:** por nombre (de 1 a 100 caracteres, sin repetir el de otra empresa activa). Las empresas se guardan en la base, no en el seed. Como el login es simulado (B7), el alta crea también un usuario de demostración para poder entrar con la nueva empresa; en producción, los usuarios se gestionarían por separado.

**Baja de empresas:**
- Es lógica: la empresa deja de aparecer en el login y en los listados, pero su historial se conserva en las métricas.
- Antes de confirmar se muestran las reservas futuras que se van a cancelar.
- Al confirmar se cancelan todas las reservas que todavía no empezaron, con el motivo "Baja del cliente". Las pasadas y las que están en curso se conservan.
- Las sesiones vigentes de sus usuarios dejan de ser válidas.

**Bloqueos de sala:**
- Por reunión interna, mantenimiento, reparación u otro motivo, con una nota opcional.
- Solo en horarios libres: si el horario ya tiene reservas, primero hay que cancelarlas.
- Cumplen las reglas de horario de N1, con un máximo de 12 horas para poder bloquear un día completo.
- Los clientes ven el horario como no disponible, sin el motivo, y los bloqueos no cuentan en la ocupación.

**Cancelación por el administrador:** reservas de cualquier empresa y bloqueos, solo antes de su inicio, con un **motivo obligatorio**. El cliente ve su reserva "Cancelada por la administración" junto con el motivo, por lo que el motivo se redacta pensando en que lo lee el cliente.

### N3 — Métricas y segmentación de clientes

**Métricas:**

| Necesidad del negocio | Métrica |
|---|---|
| Cómo se usan las salas | Ocupación por sala e instalación = horas reservadas / horas disponibles |
| Comportamiento por cliente | Horas reservadas, cantidad de reservas y tasa de cancelación por empresa |
| Baja utilización | Heatmap de ocupación: día hábil × franja de 30 minutos |
| Oportunidades comerciales | Segmentos de clientes con acción sugerida y sugerencia cruzada |

**Horas disponibles:** el horario de atención de los días hábiles menos el tiempo bloqueado, para que una sala en reparación no aparezca como subutilizada.

**Segmentos:** las empresas activas se clasifican en segmentos con una acción comercial sugerida. Una empresa puede estar en más de un segmento. El período anterior, contra el que se compara, tiene la misma cantidad de días.

| Segmento | Criterio | Acción sugerida |
|---|---|---|
| Top | Entre el 25 % de empresas con más horas (al menos una), con horas | Descuento por fidelidad |
| En caída | Tuvo horas en el período anterior y en el actual tiene como máximo el 70 % de ellas | Promoción de retención |
| Bajo uso | Menos del 25 % del promedio de horas, incluso cero | Incentivo de reactivación |
| Alta cancelación | Al menos 4 reservas y 25 % o más canceladas | Revisar política de cancelación |

**Sugerencia cruzada:** ofrecer a los clientes de bajo uso las 3 franjas del heatmap con menor ocupación. Reactiva clientes y mejora la ocupación de las salas al mismo tiempo.

**Motivo:** las promociones no deben orientarse solo a los clientes que más reservan; los de bajo uso, en caída o con alta cancelación son las oportunidades de crecimiento y de retención. Los umbrales son supuestos medibles, ajustables en una constante (`SEGMENT_THRESHOLDS`). No se implementa un motor de promociones.

---

## 2. Backend

### B1 — Base de datos: PostgreSQL

**Decisión:** PostgreSQL como única fuente de verdad para reservas y métricas.

**Motivo:**
- Resuelve la concurrencia de forma declarativa con un *exclusion constraint* sobre rangos de tiempo (B2).
- Los datos son relacionales por naturaleza (empresas → reservas → salas).
- Las métricas son consultas analíticas (agregaciones, `generate_series`, `FILTER`) que Postgres resuelve de forma nativa.

**Alternativas descartadas:**

| Opción | Motivo del descarte |
|---|---|
| MySQL / SQL Server | Requieren `SELECT ... FOR UPDATE` o aislamiento `SERIALIZABLE`; la garantía depende de que todo el código lo aplique correctamente. |
| SQLite | No tiene rangos ni exclusion constraints; la concurrencia "funciona" solo porque serializa todas las escrituras. No escala. |
| MongoDB | No tiene restricciones de solapamiento. Habría que discretizar en slots con índice único o usar transacciones con un documento de bloqueo por sala (requiere replica set). Además, el dominio es relacional. |

### B2 — Prevención de reservas superpuestas

**Decisión:** la garantía la da Postgres, no el código de la aplicación.

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (room_id WITH =, blocked_period WITH &&)
  WHERE (status = 'confirmed');
```

**Motivo:** el patrón "consultar disponibilidad y luego insertar" tiene una *race condition*: dos solicitudes simultáneas pueden ver la sala libre e insertar ambas. El constraint verifica e inserta de forma atómica.

**Comportamiento:**
- El caso de uso no consulta la disponibilidad antes de insertar: inserta y traduce el rechazo de Postgres (`23P01`) a `409 ROOM_NOT_AVAILABLE`.
- Las reservas canceladas no bloquean la sala (`WHERE status = 'confirmed'`).
- El mismo constraint cubre reservas, bloqueos y el tiempo de preparación: una reserva *ocupa* `[inicio, fin)` y *bloquea* `[inicio, fin + buffer)`, y el constraint se aplica sobre el rango bloqueado. Las métricas usan el rango ocupado.

```
buffer = 30 min
Reserva A: ocupa [10:00, 11:00) → bloquea [10:00, 11:30)
Reserva B a las 11:00 → rechazada
Reserva B a las 11:30 → aceptada
```

**Cómo se prueba:**
- 10 inserciones concurrentes en el repositorio.
- 10 solicitudes HTTP simultáneas de empresas distintas: una responde `201` y nueve `409`.
- Un test determinista en el que una transacción sin confirmar bloquea una inserción competidora, que falla al confirmarse la primera. Es el que demuestra la ausencia de *race condition*: los rechazos por sí solos también se producirían con inserciones en serie.
- Una sala con `buffer_minutes = 30` rechaza una reserva dentro del margen.

### B3 — Framework HTTP: Fastify

**Decisión:** Fastify como framework HTTP del backend.

**Motivo:**
- Validación del input por schema integrada: respuestas `400` consistentes antes de llegar a la lógica de negocio.
- `app.inject()` permite testear endpoints sin levantar el servidor ni abrir puertos.
- Hooks (`onRoute`, `onRequest`) para declarar y verificar el nivel de acceso de cada ruta en un único punto.
- Plugins encapsulados que encajan con la organización por módulo de negocio.
- Logger estructurado (pino) incluido.
- La arquitectura la define el proyecto, no el framework.

| Criterio | Fastify | Express | NestJS |
|---|---|---|---|
| Validación del input | ✅ Integrada | ❌ Requiere librería externa | ✅ `class-validator` + decoradores |
| Tests de API | ✅ `inject()` | ✅ `supertest` | ✅ Módulo de testing (más ceremonioso) |
| Boilerplate | ✅ Bajo | ✅ Bajo | ❌ Alto |
| Quién define la arquitectura | El proyecto | El proyecto | El framework |

**Alternativas descartadas:**
- **Express:** requiere armar manualmente lo que Fastify incluye (validación, tipado de rutas).
- **NestJS:** impone su estructura (módulos, inyección de dependencias, decoradores) y agrega boilerplate significativo para una primera versión.

### B4 — Acceso a datos: Kysely

**Decisión:** Kysely (query builder tipado) con migraciones en SQL.

**Motivo:** las dos partes críticas del sistema son SQL avanzado de Postgres: el exclusion constraint sobre rangos y las consultas de métricas. Kysely permite escribir ese SQL con tipado de punta a punta. Los repositorios quedan detrás de una interfaz (puerto), por lo que la implementación de acceso a datos puede cambiarse sin afectar el dominio.

**Costo asumido:** las relaciones y los joins se escriben a mano. Con cinco tablas, el costo es bajo.

| Criterio | Kysely | Drizzle | Prisma |
|---|---|---|---|
| Rangos (`tstzrange`) | ✅ Sin fricción | ⚠️ Tipo custom | ❌ Sin soporte nativo |
| Exclusion constraint | ✅ En la migración SQL | ⚠️ Migración manual | ⚠️ Migración manual |
| Métricas complejas | ✅ Natural | ⚠️ Mucho SQL crudo | ⚠️ Casi todo en `$queryRaw` |
| Relaciones / joins | ❌ A mano | ✅ API de relaciones | ✅ La mejor |
| CRUD simple | ⚠️ Más verboso | ✅ Cómodo | ✅ El más cómodo |

### B5 — Arquitectura: módulos por feature, hexagonal solo donde hay dominio

**Decisión:**

```
apps/api/src/
  modules/
    bookings/
      domain/          → reglas puras y errores de dominio
      application/     → casos de uso (crear, cancelar, bloquear)
      infrastructure/  → repositorio Kysely (implementa los puertos)
      http/            → rutas Fastify
    rooms/             → rutas + consultas
    companies/         → rutas + repositorio
    metrics/           → consultas SQL + rutas
    auth/              → login de demostración y sesión
  shared/              → configuración, conexión a la base, control de acceso, errores
```

**Conceptos aplicados:**
- **Organización por feature:** las carpetas reflejan el negocio, no el tipo técnico (`controllers`, `services`, `repositories`). Todo lo de una funcionalidad está junto.
- **Arquitectura hexagonal (puertos y adaptadores) solo en `bookings`:** el dominio queda en el centro y no conoce Fastify ni Kysely. Las dependencias apuntan hacia el dominio.
- **Módulos de lectura sin capas extra:** `rooms` y `metrics` son principalmente consultas; agregar puertos y adaptadores sería costo sin beneficio.

**Patrones:**
- **Repository:** interfaces definidas por el dominio, separadas por consumidor (`BookingRepository`, `CompanyBookingRepository`, `AdminBookingRepository`, `RoomBlockRepository`), implementadas por `KyselyBookingRepository`. El repositorio del administrador es el único sin filtro de empresa y solo se inyecta en rutas de administración.
- **Inyección de dependencias por constructor**, armada en un *composition root* sin framework de DI.
- **Errores por capa:** el adaptador convierte códigos de PostgreSQL en errores de dominio, y la capa HTTP los convierte en códigos de la API (por ejemplo, `RoomNotAvailableError` → `409 ROOM_NOT_AVAILABLE`).

**Alternativas descartadas:**
- **Hexagonal completo en todos los módulos:** consistente, pero sobreingeniería en módulos que solo leen datos.
- **Capas por tipo técnico:** familiar, pero dispersa cada funcionalidad en varias carpetas y escala mal al sumar features.

### B6 — Modelo de datos

**Diagrama:**

```
facilities ──< rooms ──< bookings >── companies ──< users
                              │                       │
                              ├── created_by ─────────┤
                              └── cancelled_by ───────┘
```

#### `facilities` — instalaciones

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `name` | `text` | Obligatorio, único |
| `address` | `text` | Opcional |
| `created_at` | `timestamptz` | Default `now()` |

#### `rooms` — salas

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `facility_id` | `uuid` | FK → `facilities`, obligatorio |
| `name` | `text` | Obligatorio; único dentro de la instalación (`UNIQUE (facility_id, name)`) |
| `capacity` | `int` | `CHECK (capacity > 0)` |
| `buffer_minutes` | `int` | Default `0`; `CHECK (buffer_minutes >= 0 AND buffer_minutes % 30 = 0)` (N1) |
| `created_at` | `timestamptz` | Default `now()` |

#### `companies` — empresas clientes

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `name` | `text` | Obligatorio; único entre las empresas activas (índice único parcial sobre `lower(name) WHERE deleted_at IS NULL`) |
| `created_at` | `timestamptz` | Default `now()` |
| `deleted_at` | `timestamptz` | `NULL` = activa (baja lógica, N2) |

#### `users` — usuarios

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `company_id` | `uuid` | FK → `companies`; `NULL` solo para el administrador |
| `role` | `text` | `'client'` o `'admin'` |
| `name` | `text` | Obligatorio |
| `email` | `text` | Único, sin distinguir mayúsculas |
| `created_at` | `timestamptz` | Default `now()` |

```sql
CHECK ((role = 'admin' AND company_id IS NULL) OR (role = 'client' AND company_id IS NOT NULL))
```

#### `bookings` — reservas y bloqueos

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `room_id` | `uuid` | FK → `rooms`, obligatorio |
| `type` | `text` | `'booking'` o `'block'` |
| `company_id` | `uuid` | FK → `companies`; obligatorio en reservas, `NULL` en bloqueos |
| `block_type` | `text` | `internal_meeting`, `maintenance`, `repair`, `other`; solo en bloqueos |
| `notes` | `text` | Opcional |
| `starts_at` | `timestamptz` | Inicio |
| `ends_at` | `timestamptz` | Fin; `CHECK (ends_at > starts_at)` |
| `blocked_until` | `timestamptz` | `ends_at + buffer_minutes` de la sala, calculado por un trigger `BEFORE INSERT OR UPDATE`; `CHECK (blocked_until >= ends_at)` |
| `period` | `tstzrange` | Generada: `tstzrange(starts_at, ends_at, '[)')`. Tiempo ocupado real; lo usan las métricas |
| `blocked_period` | `tstzrange` | Generada: `tstzrange(starts_at, blocked_until, '[)')`. Lo usa el exclusion constraint |
| `status` | `text` | `'confirmed'` o `'cancelled'`; default `'confirmed'` |
| `created_by_user_id` | `uuid` | FK → `users`, obligatorio |
| `cancelled_at` | `timestamptz` | |
| `cancelled_by_user_id` | `uuid` | FK → `users` |
| `cancellation_reason` | `text` | |
| `created_at` | `timestamptz` | Default `now()` |

**Constraints:**

```sql
-- Sin solapamientos entre reservas y bloqueos confirmados de una misma sala (B2)
EXCLUDE USING gist (room_id WITH =, blocked_period WITH &&) WHERE (status = 'confirmed')

-- Coherencia entre reserva y bloqueo
CHECK (
  (type = 'booking' AND company_id IS NOT NULL AND block_type IS NULL)
  OR (type = 'block' AND company_id IS NULL AND block_type IS NOT NULL)
)

-- Una cancelación registra cuándo y quién; una reserva no cancelada no tiene datos de cancelación
CHECK (
  (status <> 'cancelled' OR (cancelled_at IS NOT NULL AND cancelled_by_user_id IS NOT NULL))
  AND (status = 'cancelled' OR (cancelled_at IS NULL AND cancelled_by_user_id IS NULL))
)
```

Todos los constraints tienen nombre explícito, y los tests verifican el código de error de PostgreSQL y el constraint que rechaza cada caso.

**Índices:**
- GiST del exclusion constraint (también acelera la consulta de ocupación por sala y día).
- `bookings (company_id, starts_at)`: listado de reservas de una empresa.
- `bookings (starts_at) WHERE status = 'confirmed' AND type = 'booking'`: base de las métricas por período.

**Decisiones del modelo:**

| # | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| 1 | Tabla `facilities` | El enunciado menciona instalaciones y su crecimiento ("incorporar más instalaciones"). Habilita métricas por instalación. | Solo salas |
| 2 | Tabla `users` | Una empresa tiene varios empleados; permite auditar quién reservó y quién canceló. | La empresa como usuario |
| 3 | Identificadores UUID | No son adivinables: impiden probar identificadores consecutivos de otras empresas. Barrera adicional al filtro por sesión. | IDs numéricos |
| 4 | `starts_at` / `ends_at` con rangos generados | La aplicación trabaja con dos fechas simples; Postgres genera los rangos y no pueden desincronizarse. | Guardar solo el rango |
| 5 | `cancelled_by_user_id` | Registra quién canceló, no solo el rol (el rol se obtiene del usuario). | Columna con el rol |
| 6 | `blocked_until` calculado por un trigger | Postgres exige funciones inmutables en las columnas generadas, y sumar un intervalo a un `timestamptz` no lo es. El trigger aplica la regla en cualquier camino de inserción (seed, scripts, consultas manuales). | Subconsulta en el `INSERT` del repositorio |
| 7 | Reservas y bloqueos en la misma tabla (`type`) | El mismo exclusion constraint impide superponer una reserva con un bloqueo, incluso ante solicitudes concurrentes. | Tabla de bloqueos aparte |
| 8 | Baja lógica (`deleted_at`) | Borrar una empresa eliminaría su historial, rompería las métricas y violaría las claves foráneas. | Borrado físico |

**Reglas que quedan en el dominio y no en la base:** el motivo obligatorio cuando cancela el administrador (la base no conoce el rol de quien cancela sin consultar otra tabla) y las reglas de horario de N1.

### B7 — Sesión: login simulado + JWT

**Decisión:** el frontend ofrece un selector de usuarios de demostración, sin contraseñas. El backend emite un JWT firmado con el identificador del usuario, que viaja en una cookie `httpOnly`.

**Regla central:** la empresa se obtiene **siempre del usuario autenticado**, nunca del body, query string ni URL. El rol y la empresa se leen de la base en cada request, no del token: un cambio de rol o una baja tienen efecto inmediato, y un token emitido antes de la baja de su empresa responde `401 COMPANY_INACTIVE`.

**Motivo:** el aislamiento lo garantiza el servidor. Reproduce el mismo flujo que una autenticación real; reemplazarlo por un proveedor de identidad (Auth0, Microsoft Entra ID) solo afecta al endpoint de login.

**Alternativa descartada:** header `X-Company-Id`. Más simple, pero cualquier cliente puede suplantar a otra empresa modificando el header.

**Límite explícito:** el login de demostración ("elegir un usuario") **no es un mecanismo seguro** y se documenta como tal; solo está disponible con `AUTH_MODE=demo`. Lo que sí se implementa de forma segura es todo lo posterior a la identificación: sesión, autorización por rol, aislamiento entre empresas y validación (B8).

### B8 — API REST y seguridad

#### Endpoints (prefijo `/api/v1`)

**Públicos**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Estado del servicio |
| GET | `/auth/demo-users` | Usuarios para el selector (nombre, empresa, rol). Solo con `AUTH_MODE=demo` |
| POST | `/auth/login` | `{ userId }` → establece la cookie de sesión. Solo con `AUTH_MODE=demo` |

**Autenticados (cualquier rol)**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/auth/me` | Usuario actual |
| POST | `/auth/logout` | Elimina la cookie de sesión |
| GET | `/facilities` | Instalaciones con sus salas |
| GET | `/availability?date=&facilityId=` | Grilla del día: cada bloque de 30 minutos como `free`, `occupied`, `blocked`, `own` o `past`. Nunca expone datos de reservas ajenas |
| GET | `/booking-rules` | Duración máxima vigente (`null` sin máximo), para que la interfaz ofrezca solo fines válidos |

**Cliente**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/bookings?from=&to=&status=&order=&page=&pageSize=` | Reservas de la empresa del usuario. Paginado (`pageSize` 1 a 100, por defecto 20) y con un rango máximo de 366 días |
| POST | `/bookings` | `{ roomId, startsAt, endsAt }` → `201`; `409 ROOM_NOT_AVAILABLE` ante conflicto |
| GET | `/bookings/:id` | Solo si pertenece a la empresa; si no, `404` |
| POST | `/bookings/:id/cancel` | Solo reservas propias y antes de su inicio |

La cancelación es `POST /cancel` y no `DELETE` porque no elimina el registro: cambia su estado.

**Administrador (`/admin/*`)**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/admin/bookings?companyId=&roomId=&facilityId=&from=&to=&status=&type=&page=&pageSize=` | Todas las reservas y bloqueos, ordenados por inicio, paginados y con un rango máximo de 366 días |
| POST | `/admin/bookings/:id/cancel` | `{ reason }` obligatorio; solo antes del inicio |
| POST | `/admin/blocks` | `{ roomId, startsAt, endsAt, blockType, notes? }` → `201` |
| GET | `/admin/companies` | Empresas activas, ordenadas por nombre |
| POST | `/admin/companies` | `{ name }` → `201`; crea también su usuario de demostración |
| GET | `/admin/companies/:id/deletion-preview` | Reservas confirmadas que todavía no empezaron |
| DELETE | `/admin/companies/:id` | Baja lógica y cancelación de reservas futuras en una transacción |
| GET | `/admin/metrics/occupancy?from=&to=&groupBy=room\|facility` | Ocupación por sala o instalación |
| GET | `/admin/metrics/companies?from=&to=` | Uso por empresa |
| GET | `/admin/metrics/heatmap?from=&to=&facilityId=` | Ocupación por día hábil y franja horaria |
| GET | `/admin/metrics/segments?from=&to=` | Segmentos de clientes, acciones sugeridas y franjas de menor ocupación |

**Disponibilidad:** prioridad de estados `past` → `own` → `blocked` → `occupied` → `free`. El tiempo de preparación posterior a una reserva se muestra como `occupied`, y el administrador ve las reservas de las empresas como `occupied`. Solo se consultan días hábiles entre hoy y 90 días.

**Documentación:** OpenAPI generada desde los schemas Zod, con Swagger UI en `/api/docs`.

**Formato de error único:**

```json
{
  "error": {
    "code": "ROOM_NOT_AVAILABLE",
    "message": "The room is already booked for that time slot.",
    "details": {},
    "requestId": "b6f1c2e0-..."
  }
}
```

#### Consistencia ante solicitudes simultáneas

- **Reservas superpuestas:** exclusion constraint (B2).
- **Cancelación atómica:** una actualización condicional (`status = 'confirmed' AND starts_at > now`, con la hora del servidor), para el cliente y para el administrador. Ante dos solicitudes simultáneas solo una cancela y la otra recibe `409 BOOKING_ALREADY_CANCELLED`; una reserva que ya empezó responde `422 BOOKING_ALREADY_STARTED`.
- **Baja de empresa frente a una reserva nueva:** la baja bloquea la fila de la empresa con su `UPDATE`, y la creación de reservas es un único `INSERT ... SELECT FROM companies WHERE deleted_at IS NULL FOR SHARE`. Una reserva que compite con la baja se cancela o se rechaza con `401 COMPANY_INACTIVE`; nunca queda confirmada.
- **Nombres de empresa:** el índice único parcial de B6 resuelve dos altas simultáneas con el mismo nombre (`409 COMPANY_NAME_TAKEN`).

#### Seguridad por capas

**1. Sesión**
- JWT en cookie `httpOnly`, `SameSite=Strict` y `Secure`: el token no es accesible desde JavaScript (mitiga robo por XSS) y `SameSite=Strict` mitiga CSRF.
- El token se lee **solo** de la cookie: `@fastify/jwt` también acepta el header `Authorization`, por lo que se fuerza la extracción desde la cookie.
- Frontend y API en el mismo origen (proxy de Vite en desarrollo, Nginx en Docker): no se habilita CORS.
- Firma HS256 con el algoritmo fijado en la verificación (evita el ataque `alg: none`).
- `JWT_SECRET` desde variable de entorno, de al menos 32 caracteres; sin secreto por defecto, la API no inicia.
- Expiración de 8 horas.
- `AUTH_MODE` vale `disabled` por defecto. El login con un usuario inexistente responde `401 UNAUTHENTICATED`, y el de un usuario de una empresa dada de baja, `401 COMPANY_INACTIVE`. Cualquier error de verificación del token responde `401` con un mensaje genérico.

**2. Autorización (denegado por defecto)**
- Cada ruta declara su nivel de acceso (`config.access`: `public`, `authenticated`, `client` o `admin`), y la aplicación no inicia si una ruta no lo declara. Las rutas de `/api/docs` son públicas.
- Un hook `onRequest` exige la sesión antes de validar el request, para no revelar la forma de un endpoint a quien no está autenticado.
- `client` existe porque el administrador no tiene empresa y no crea reservas: un cliente en una ruta `admin`, o un administrador en una ruta `client`, recibe `403 FORBIDDEN`.
- Un test recorre todas las rutas registradas y verifica que cada una declare su nivel de acceso.

**3. Aislamiento entre empresas**
- Los métodos de repositorio del cliente exigen la empresa como parámetro obligatorio.
- Recursos de otra empresa → `404` (no `403`), para no revelar su existencia.
- Identificadores UUID, no adivinables (B6).
- La disponibilidad muestra "ocupado" sin datos del titular de la reserva.
- El cliente ve si una reserva la canceló su empresa o la administración, sin el usuario administrador.

**4. Validación de entrada**
- Schemas Zod en modo estricto: los campos desconocidos se rechazan (evita *mass assignment*: un cliente no puede enviar `companyId`, `status` ni `type`).
- Fechas en ISO 8601 con zona horaria obligatoria.
- Límites de longitud en textos (motivo y notas, hasta 500 caracteres; nombre de empresa, hasta 100), rango máximo de fechas consultables y `pageSize` máximo de 100.
- Límite de tamaño del body: 100 KB.
- Consultas parametrizadas con Kysely; prohibido `sql.raw` con datos provistos por el usuario.

**5. Protección del servicio**
- Rate limiting con `@fastify/rate-limit`: un límite general configurable (`RATE_LIMIT_MAX`) y límites más estrictos en el login (10 por minuto por IP) y en la creación de reservas.
- Headers de seguridad con `@fastify/helmet`, incluida una Content Security Policy con `style-src 'self'` en la API; la documentación de `/api/docs` permite estilos inline porque Swagger UI los necesita.
- El pool de conexiones registra un listener de `error`, para que una conexión cortada por la base no detenga el proceso.

**6. Errores y logs**
- Errores `500` con mensaje genérico, sin stack trace, con `requestId` para trazabilidad.
- Logs con cookies y headers de autorización redactados.
- Auditoría en los datos: `created_by_user_id` y `cancelled_by_user_id` (B6).

**7. Hora del sistema: el cliente no decide qué hora es**

Riesgo: un usuario cambia la hora de su computadora para reservar en el pasado, reservar una sala ocupada o cancelar una reserva que ya empezó.

- **Las reglas de tiempo se validan con el reloj del servidor.** La API inyecta un `clock` con la hora del proceso en los casos de uso de crear reserva, cancelar (cliente y administrador) y crear bloqueos.
- **El cliente nunca envía la hora actual.** El body de `POST /bookings` solo acepta `roomId`, `startsAt` y `endsAt`. Una reserva en el pasado responde `422 BOOKING_IN_PAST` aunque el reloj del usuario diga otra cosa.
- **La superposición no depende de la hora:** el exclusion constraint (B2) rechaza cualquier reserva que se superponga con otra confirmada.
- **El estado `past` de la grilla lo calcula el servidor**, no el navegador.
- **La hora del navegador solo afecta la presentación:** la línea "Ahora", la fecha con la que se abre la grilla y los días habilitados en los calendarios. Con el reloj alterado, el usuario puede ver mal esas tres cosas, pero la API rechaza la consulta o la reserva.
- **Probado:** el `clock` inyectable permite fijar la hora en los tests de dominio y de endpoints, que verifican los rechazos con la hora del servidor.

#### Códigos de error

El backend responde con un **código de error estable**, definido en `packages/shared`, y la interfaz lo traduce a un mensaje en español neutro y formal (usted).

| Código | HTTP | Mensaje en la interfaz |
|---|---|---|
| `VALIDATION_ERROR` | 400 | "Algunos datos no son válidos. Revise los campos y vuelva a intentarlo." |
| `CANCELLATION_REASON_REQUIRED` | 400 | "Indique el motivo de la cancelación." |
| `UNAUTHENTICATED` | 401 | "Su sesión venció. Inicie sesión de nuevo." |
| `COMPANY_INACTIVE` | 401 | "Su empresa fue dada de baja. Comuníquese con la administración." |
| `FORBIDDEN` | 403 | "No tiene permiso para realizar esta acción." |
| `BOOKING_NOT_FOUND` | 404 | "La reserva no existe." (también ante reservas de otra empresa) |
| `ROOM_NOT_FOUND` | 404 | "La sala no existe." |
| `FACILITY_NOT_FOUND` | 404 | "La instalación no existe." |
| `COMPANY_NOT_FOUND` | 404 | "La empresa no existe." |
| `NOT_FOUND` | 404 | "No se encontró lo que busca." |
| `ROOM_NOT_AVAILABLE` | 409 | "La sala ya está reservada en ese horario." |
| `BOOKING_ALREADY_CANCELLED` | 409 | "La reserva ya estaba cancelada." |
| `COMPANY_NAME_TAKEN` | 409 | "Ya existe una empresa con ese nombre." |
| `PAYLOAD_TOO_LARGE` | 413 | "La solicitud es demasiado grande." |
| `INVALID_TIME_SLOT` | 422 | "Los horarios deben ser en bloques de 30 minutos." |
| `INVALID_DURATION` | 422 | "La reserva debe durar al menos 30 minutos, terminar el mismo día y no superar la duración máxima permitida." |
| `OUTSIDE_BUSINESS_HOURS` | 422 | "Fuera del horario disponible: lunes a viernes de 8 a 20 h." |
| `BOOKING_IN_PAST` | 422 | "No se puede reservar en una fecha u horario pasado." |
| `BOOKING_TOO_FAR_AHEAD` | 422 | "Solo se puede reservar con hasta 90 días de anticipación." |
| `BOOKING_ALREADY_STARTED` | 422 | "No se puede cancelar una reserva que ya comenzó." |
| `RATE_LIMITED` | 429 | "Demasiados intentos. Espere un momento y vuelva a intentarlo." |
| `INTERNAL_ERROR` | 500 | "Ocurrió un error en el servidor. Vuelva a intentarlo más tarde." |

#### Tests de seguridad
- La empresa A no puede ver, listar ni cancelar reservas de la empresa B (`404`).
- Un cliente en `/admin/*` recibe `403`; sin sesión, `401`.
- Un body con `companyId`, `status` o un campo desconocido recibe `400`.
- Un token con firma inválida, vencido o con `alg: none` recibe `401`.
- El login de demostración responde `404` si `AUTH_MODE` no es `demo`.
- La disponibilidad no expone datos de otras empresas.
- Todas las rutas registradas declaran su nivel de acceso.

### B9 — Métricas: SQL sobre PostgreSQL

**Decisión:** las métricas de N3 se calculan con consultas SQL sobre los mismos datos de reservas, en endpoints exclusivos del administrador.

**Motivo:** son **métricas de negocio** y los datos ya están en la tabla de reservas, que es la fuente de verdad. Herramientas como PostHog, Google Analytics/GTM, LogRocket o Firebase Analytics miden **comportamiento de producto** (clics, funnels, sesiones): duplicarían datos en un tercero y requerirían cuentas y servicios cloud.

| | Métricas de negocio (en alcance) | Analytics de producto (fuera de alcance) |
|---|---|---|
| Pregunta | ¿Qué salas se usan? ¿Qué cliente reserva más? | ¿Dónde hacen clic? ¿Abandonan el formulario? |
| Fuente | Datos propios (`bookings`) | Eventos del navegador |
| Herramienta | SQL | PostHog, GA/GTM, LogRocket |

**Cálculo:**
- Las cuatro métricas exigen `from` y `to` (fechas locales inclusive, hasta 366 días); una reserva cuenta según su inicio.
- La ocupación por instalación suma las horas de sus salas en lugar de promediar tasas.
- El heatmap tiene 120 celdas (lunes a viernes, franjas de 30 minutos de 08:00 a 20:00) y descuenta los bloqueos de los minutos disponibles.
- El uso por empresa incluye las dadas de baja, con `active: false`.
- Las agregaciones se hacen en SQL (`FILTER`, `generate_series`) y el calendario se calcula en TypeScript. Horas con 2 decimales y tasas con 4, redondeadas solo al serializar.

---

## 3. Frontend

### F1 — Stack del frontend

**Decisión:**

| Necesidad | Herramienta | Motivo |
|---|---|---|
| Build y dev server | Vite | Estándar para React + TypeScript |
| Rutas | React Router | Vistas de cliente y administrador con rutas protegidas por rol |
| Estado del servidor | TanStack Query | Cache, estados de carga y error; invalidación de la disponibilidad tras reservar, cancelar o bloquear |
| Componentes de UI | **Mantine** (`@mantine/core`, `@mantine/dates`, `@mantine/hooks`, `@mantine/notifications`) | Ver F2 |
| Estilos | **Sistema nativo de Mantine**: props de estilo, CSS Modules y prop `mod` | Un único sistema de estilos |
| Formularios | Componentes de Mantine con estado local | Los formularios son cortos; la validación definitiva la hace la API con los schemas de `packages/shared` |
| Fechas y zona horaria | `Intl` con la zona `America/Argentina/Buenos_Aires` | Conversión UTC ↔ hora de Argentina sin dependencias; `dayjs` solo como requisito de `@mantine/dates` |
| Gráficos | CSS | Barras y heatmap de una sola serie |

**Librerías evaluadas y no incorporadas:** React Hook Form, date-fns y Recharts. Los formularios son cortos, `Intl` resuelve la zona horaria y los gráficos tienen una sola serie: cada una habría agregado una dependencia sin resolver un problema real.

**Mensajes de error:** la interfaz traduce cada código de la API (B8) a un mensaje propio; nunca muestra el mensaje técnico de la API.

### F2 — Librería de componentes: Mantine

**Motivo:**
- **Fechas:** `DatePickerInput` y `DatePicker` con exclusión de fines de semana y fechas fuera de rango, y el día actual resaltado.
- **Diálogos y notificaciones:** `Modal` para confirmar reservas, cancelaciones y bajas, y `notifications.show` para los resultados de cada operación.
- Más liviana que MUI y con un sistema de estilos propio.

**Estilos sin condicionales en el `className`:** se usa la prop `mod`, que genera atributos `data-*`:

```tsx
<Box className={classes.card} mod={{ cancelled: isCancelled }} />
```

```css
.card[data-cancelled] { opacity: 0.5; }
```

**Alternativas evaluadas:**

| Opción | Motivo del descarte |
|---|---|
| MUI | Requiere más código en las pantallas clave (diálogos con estado, notificaciones manuales). El selector de rango (`DateTimeRangePicker`) es de pago. |
| shadcn/ui + Tailwind | Mayor control visual, pero requiere componer manualmente el selector de fecha. |
| Mantine + styled-components | Dos sistemas de estilos conviviendo; estado de mantenimiento de styled-components en discusión. |

### F3 — Selección de horario y pantallas angostas

- **Grilla del día:** salas en columnas y bloques de 30 minutos en filas, con su estado tal como lo devuelve la API. Es el selector de disponibilidad y se construye a medida, porque la vista por recurso de FullCalendar es de pago.
- **Interacción:** con el mouse, un clic en un bloque libre o un arrastre para marcar el rango; en pantallas táctiles, un toque, porque el arrastre impediría desplazar la página. El fin se elige entre los horarios posibles según la disponibilidad y la duración máxima (`GET /booking-rules`).
- **Pantallas angostas (menos de 768 px):** un único punto de corte, resuelto con `useMediaQuery` donde cambia la estructura y con media queries de CSS donde solo cambia el estilo. Una sala por vez en la grilla, listados apilados y la navegación en una barra inferior fija, sin desplazamiento horizontal del contenido.

---

## 4. Decisiones transversales

### T1 — Repositorio: monorepo con pnpm workspaces y paquete compartido

**Decisión:**

```
apps/
  api/        → backend (Fastify)
  web/        → frontend (React)
packages/
  shared/     → schemas Zod, tipos y códigos de error compartidos
```

**Motivo:**
- Una única fuente de verdad del contrato de la API: los tipos de TypeScript se derivan de los schemas Zod (`z.infer`), y un cambio en un campo produce errores de compilación en ambos lados.
- En el backend, la integración Zod ↔ Fastify usa `@fastify/type-provider-zod`, el type provider oficial de Fastify, que genera también la documentación OpenAPI.
- Un único `pnpm install` y comandos unificados desde la raíz.

**Costo asumido:** configuración inicial de workspaces y de un `tsconfig` base compartido.

**Alternativa descartada:** carpetas `backend/` y `frontend/` independientes. Más simple de configurar, pero los tipos se duplican manualmente y las desincronizaciones se detectan recién en runtime.

### T2 — Ejecución local: Docker Compose

**Decisión:** dos formas de ejecutar el proyecto, ninguna requiere instalar PostgreSQL.

| Forma | Archivo | Qué levanta |
|---|---|---|
| Todo en uno | `docker-compose.stack.yml` (`pnpm stack:up`) | PostgreSQL, un paso único que aplica las migraciones y carga los datos de demostración, la API y Nginx sirviendo la interfaz con `/api` redirigido a la API, en `http://localhost:8080` |
| Por partes | `docker-compose.yml` (`pnpm db:up`) | Solo PostgreSQL; la API (`pnpm dev:api`) y la interfaz (`pnpm dev:web`) se ejecutan por separado para desarrollar |

**Motivo:** el enunciado exige que la aplicación "pueda ejecutarse localmente siguiendo las instrucciones del repositorio" y aclara que no se requiere despliegue ni infraestructura cloud. Docker garantiza el mismo entorno en cualquier máquina.

**Detalles:**
- El stack usa su propio proyecto de Compose y variables `STACK_*`, para no interferir con la base de desarrollo ni con el `.env` local.
- La imagen de la API ejecuta TypeScript con `tsx`: el backend no tiene un paso de compilación y `packages/shared` se consume desde sus fuentes.

**Versiones del entorno:**

| Componente | Versión | Motivo |
|---|---|---|
| Node.js | 22.23.4 (`.nvmrc`; `engines: >=22.13`) | ESLint 10 exige Node ≥ 22.13. El CI la lee con `node-version-file: .nvmrc` |
| pnpm | 9.15.9 (`packageManager`) | Gestor del monorepo |
| TypeScript | 6.0.x | TypeScript 7 (compilador nativo en Go) no es compatible: typescript-eslint soporta `<6.1` y TypeScript 7 aún no expone la API de JavaScript que usan las herramientas del ecosistema |
| PostgreSQL | 18 (`postgres:18-alpine`) | Última versión estable; incluye `btree_gist` |

### T3 — Testing

**Decisión:** testing por capas, con el mayor esfuerzo en la integración contra PostgreSQL real.

| Capa | Herramienta | Qué se prueba |
|---|---|---|
| Integración del backend | Vitest + Testcontainers (PostgreSQL real) | Concurrencia (N reservas simultáneas → exactamente una exitosa), aislamiento entre empresas, constraint con buffer, baja con cancelación de reservas futuras, métricas |
| Endpoints | Vitest + `app.inject()` (Fastify) | Códigos HTTP y de error, permisos por rol, validación estricta |
| Dominio | Vitest (unitarios, sin base de datos) | Reglas de N1 con un reloj inyectable |
| Frontend | Vitest + React Testing Library + MSW | Pantallas y formularios contra la API simulada, con el reloj fijado |
| End-to-end | Playwright | Un test por flujo crítico: reservar, arrastrar, cancelar, la cancelación con motivo del administrador, las métricas y las pantallas de teléfono |

**Motivo:**
- Las garantías críticas (no superposición y aislamiento entre empresas) viven en la base de datos; un mock no las prueba.
- **Testcontainers** levanta un PostgreSQL limpio y aislado por corrida y lo descarta al finalizar. No depende de la base de Docker Compose ni altera sus datos.
- **Vitest** como runner único en todo el monorepo.
- Los E2E usan su propia base (`fontanella_e2e`), recreada en cada corrida. Cada usuario inicia sesión una sola vez en un proyecto `setup`, y los tests reutilizan esa sesión para no superar el límite de inicios de sesión de la API. Pueden correr contra el stack de Docker con `E2E_BASE_URL`.
- El CI ejecuta lint, formato, typecheck, tests y el build de la interfaz en cada pull request y en cada push a `main`.

**Por qué Vitest y no Jest:**

| Criterio | Vitest | Jest |
|---|---|---|
| TypeScript | Nativo | Requiere transformador (`ts-jest`, Babel o SWC) |
| ESM | Nativo | Soporte experimental (`--experimental-vm-modules`) |
| Frontend con Vite | Reutiliza la configuración de Vite (alias, CSS Modules, plugins) | Requiere replicar esa configuración |
| API | `vi.fn()`, `describe`, `it`, `expect` | Prácticamente idéntica (`jest.fn()`) |
| Madurez | Alta | Máxima (estándar histórico) |

### T4 — Metodología (SDD + TDD) y herramientas de desarrollo

**Decisión:** el desarrollo combina desarrollo guiado por especificaciones (SDD) con desarrollo guiado por pruebas (TDD), asistido por las siguientes herramientas.

| Herramienta | Versión | Rol |
|---|---|---|
| OpenSpec | 1.14.2 | Especificaciones y propuestas de cambio (SDD) |
| Engram | 3.7.0 | Memoria persistente del agente entre sesiones |
| Context7 | MCP `@upstash/context7-mcp` 2.2.5 | Documentación actualizada de librerías, para evitar APIs desactualizadas |
| CodeGraph | 1.6.2 | Índice del código (símbolos, llamadas, impacto de cambios) |
| Skills `react-19`, `typescript`, `zod-4`, `playwright` | Gentleman-Skills | Patrones de las tecnologías del proyecto |
| Skill `frontend-design` | Anthropic | Dirección de diseño y redacción de la interfaz: los mensajes de error explican qué pasó y cómo resolverlo |
| Skill `make-interfaces-feel-better` | jakubkrehel | Pulido de interfaz: radios, sombras, tipografía, números tabulares, áreas de click |
| Skill `transitions-dev` | transitions.dev | Transiciones CSS con soporte de `prefers-reduced-motion` |

**Metodología:**

1. **Especificación (SDD):** `/opsx:propose` genera un borrador de propuesta, especificaciones con escenarios y tareas, que se revisa y se ajusta antes de aprobarlo.
2. **Prueba primero (TDD):** cada escenario se traduce en un test que se ve fallar (RED); el resultado se registra en las tareas.
3. **Implementación y refactor:** se implementa lo necesario para que los tests pasen y se mejora el código con los tests en verde. Ningún commit contiene tests en rojo.
4. **Cierre:** `/opsx:archive` actualiza las especificaciones principales en `openspec/specs/`, que quedan como la fuente de verdad del comportamiento.

**Regla para tests que no pasan:** un test solo se modifica si el test estaba mal (por ejemplo, no reflejaba la especificación), nunca para ocultar un error del código; el motivo se explica en el commit.

**Idioma:** los artefactos de OpenSpec, en castellano neutro; el código, los tests y los commits (Conventional Commits), en inglés.

**Adaptación de las skills al proyecto:** las skills son genéricas y no todas sus reglas aplican. Se revisó el contenido de cada skill antes de instalarla y se modificaron las reglas que no correspondían al proyecto:

| Skill | Regla | Aplicación en este proyecto |
|---|---|---|
| `react-19` | "Server Components First", `"use server"`, Actions de servidor | **No aplica.** El frontend es una SPA con Vite, sin Server Components. |
| `react-19` | Sin memoización manual (`useMemo`, `useCallback`) | **Eliminada de la skill.** Se reemplazó por una guía de memoización justificada: se usa ante cálculos costosos, referencias pasadas a componentes con `memo` o dependencias de hooks; no se usa por costumbre. No se activa el React Compiler. |
| `react-19` | Evitar `useEffect` salvo que sea explícitamente necesario | **Agregada a la skill.** Los valores derivados se calculan en el render, las acciones del usuario van en los manejadores de eventos y los datos del servidor se obtienen con TanStack Query. `useEffect` se reserva para sincronizar con sistemas externos, con limpieza y un comentario que lo justifique. |
| `react-19` | Imports nombrados, `ref` como prop | Aplica. |
| `typescript` | Objetos `as const` como fuente de los tipos union | Aplica; encaja con los códigos de error de `packages/shared`. |
| `zod-4` | API de Zod 4 | Aplica. `@fastify/type-provider-zod` 1.x requiere Zod `>=4.2`. |
| `playwright` | Page Objects y selectores por rol o label | Aplica a los E2E. |

**Precedencia entre skills de diseño:** si dos skills dan valores distintos para un mismo detalle de animación, prima `make-interfaces-feel-better` sobre `transitions-dev`. Los componentes de Mantine conservan sus transiciones nativas.

### T5 — Datos de demostración

**Decisión:** el seed carga el catálogo (dos instalaciones con cinco salas, cuatro empresas con un usuario cada una y un administrador) y 12 semanas de reservas pasadas relativas al día en que se ejecuta, para que las métricas tengan datos desde el primer arranque y la demostración nunca quede desactualizada.

**Diseño de la historia:**
- Volumen realista: de 4 a 5 reservas por semana por empresa, y una o dos cancelaciones de ejemplo.
- Cada segmento de N3 tiene una empresa que lo representa: Atlas (top), Brightline (en caída), Cedar (inactiva en las últimas 4 semanas, en caída y de bajo uso) y Driftwood (alta cancelación).
- Las franjas de 08:00 a 09:00 y los viernes desde las 16:00 quedan vacías, para que el heatmap muestre períodos de baja ocupación, y hay un bloqueo de mantenimiento por instalación.

**Repetible sin pisar datos reales:**
- El generador es determinista (PRNG con semilla fija).
- Las filas usan UUIDs con un prefijo fijo: al repetir el seed se borra y se regenera solo esa historia.
- `ON CONFLICT DO NOTHING` omite los tramos que chocan con reservas creadas por los usuarios.
- Los tests cargan solo el catálogo, no la historia.

---

## Supuestos adoptados

- **Horario de atención:** lunes a viernes de 08:00 a 20:00. Define las horas disponibles para el cálculo de ocupación.
- **Autenticación:** login simulado sin contraseñas (B7).
- **Despliegue:** no se realiza; ejecución local con Docker (T2).
- **Reglas de reserva:** ver N1 (zona horaria, intervalos semiabiertos, bloques de 30 minutos, duración, anticipación, cancelación).
- **Tiempo de preparación entre reservas:** desactivado (`buffer_minutes = 0`); su activación es una decisión comercial del cliente.
- **Umbrales de los segmentos:** supuestos medibles, ajustables en una constante (N3).

## Fuera de alcance (mejoras para una próxima versión)

- Analytics de producto (PostHog, LogRocket) para medir el funnel de reserva y los intentos fallidos por conflicto.
- *Materialized views* para las métricas si crece el volumen de datos.
- Notificación por mail al cliente cuando el administrador cancela su reserva o da de baja a la empresa.
- Edición de empresas y alta, baja y modificación de salas desde la interfaz (actualmente las salas se cargan por seed).
- Duración máxima por sala o por empresa.
- Motor de promociones real (cupones, descuentos aplicados en la reserva).
- Autenticación real con proveedor de identidad (por ejemplo, Microsoft Entra ID).
- Header `Idempotency-Key` en la creación de reservas para evitar duplicados por reintentos de red.
- Row Level Security de Postgres como segunda barrera de aislamiento multiempresa.
- Paso de compilación del backend para reducir la imagen de Docker de la API.
- Despliegue a producción. Camino propuesto: Azure Container Apps para backend y frontend, y Azure Database for PostgreSQL (Flexible Server) para la base de datos.

## Decisiones pendientes del negocio

No quedan decisiones técnicas pendientes. Quedan a definir por el negocio, con el mecanismo ya implementado:

- Activar el tiempo de preparación entre reservas en alguna sala (`buffer_minutes`, hoy en 0; ver N1).
- Fijar una duración máxima de las reservas (`BOOKING_MAX_DURATION_MINUTES`, hoy sin máximo; ver N1).
