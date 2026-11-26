# Fontanella: reservas de salas de reuniones

Aplicación web para que varias empresas clientes reserven salas de reuniones sin superposiciones y para que la empresa administradora tenga una visión global de la actividad y métricas de uso.

Resuelve los puntos del enunciado:

- Disponibilidad de salas, reserva por fecha y período, consulta y cancelación de reservas propias, con mensajes claros cuando una operación falla.
- Ninguna sala queda reservada dos veces en el mismo horario, incluso ante solicitudes simultáneas.
- Reservas persistidas en PostgreSQL.
- Separación entre empresas: cada una ve solo su información; el administrador ve todo.
- Métricas de ocupación, uso por empresa y segmentos de clientes con acciones comerciales sugeridas.

## Cómo ejecutarlo

Hay dos formas. Ninguna requiere instalar PostgreSQL: la base siempre corre en Docker.

| Opción                              | Para qué                                 | Requisitos                |
| ----------------------------------- | ---------------------------------------- | ------------------------- |
| A. Todo en Docker                   | Probar la aplicación con un solo comando | Docker con Docker Compose |
| B. Base en Docker, API y web aparte | Desarrollar o ver los logs de cada parte | Docker, Node 22 y pnpm 9  |

### Opción A: todo en Docker

```bash
pnpm stack:up
# sin pnpm:
docker compose -f docker-compose.stack.yml up --build -d --wait
```

Levanta PostgreSQL, un paso que aplica las migraciones y carga los datos de demostración, la API y Nginx sirviendo la interfaz.

| Qué           | Dónde                               |
| ------------- | ----------------------------------- |
| Aplicación    | http://localhost:8080               |
| API (Swagger) | http://localhost:8080/api/docs      |
| OpenAPI JSON  | http://localhost:8080/api/docs/json |

Para detenerlo y borrar sus datos:

```bash
pnpm stack:down
# sin pnpm: docker compose -f docker-compose.stack.yml down -v
```

Notas:

- Abrir la aplicación en `localhost`: la cookie de sesión es `Secure` y los navegadores solo la aceptan por HTTPS o en `localhost`.
- Usa su propio proyecto de Compose y no interfiere con la base de la opción B.
- Variables opcionales: `STACK_WEB_PORT` (8080), `STACK_JWT_SECRET`, `STACK_RATE_LIMIT_MAX` (100), `STACK_BOOKING_MAX_DURATION_MINUTES` (0) y `STACK_LOG_LEVEL` (`info`). El secreto JWT por defecto es solo para la demostración local.

### Opción B: base en Docker, API y web por separado

1. Instalar las dependencias (Node 22 según `.nvmrc`; `corepack enable` activa pnpm si no está instalado):

   ```bash
   nvm use
   corepack enable
   pnpm install
   ```

2. Crear el archivo `.env` en la raíz a partir de `.env.example` y verificar estos valores:

   ```bash
   DATABASE_URL=postgres://fontanella:fontanella@127.0.0.1:5432/fontanella
   JWT_SECRET=<un texto aleatorio de 32 caracteres o más>
   AUTH_MODE=demo
   ```

3. Levantar solo la base en Docker, aplicar las migraciones y cargar los datos de demostración:

   ```bash
   pnpm db:up
   pnpm db:migrate
   pnpm db:seed
   ```

4. Levantar la API y la interfaz, cada una en su terminal:

   ```bash
   pnpm dev:api    # http://127.0.0.1:3000 (Swagger en /api/docs)
   pnpm dev:web    # http://localhost:5173, redirige /api a la API
   ```

5. Para detener: `Ctrl+C` en cada terminal y `docker compose stop db`. Los datos de la base se conservan entre corridas.

Variables de entorno de la API (leídas de `.env` en la raíz):

| Variable                       | Por defecto | Descripción                                                             |
| ------------------------------ | ----------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`                 | (requerida) | Conexión a PostgreSQL                                                   |
| `JWT_SECRET`                   | (requerida) | Mínimo 32 caracteres                                                    |
| `AUTH_MODE`                    | `disabled`  | `demo` habilita el login simulado                                       |
| `HOST`                         | `127.0.0.1` | Interfaz de escucha                                                     |
| `PORT`                         | `3000`      | Puerto de la API                                                        |
| `LOG_LEVEL`                    | `info`      | Nivel de log de pino                                                    |
| `RATE_LIMIT_MAX`               | `100`       | Solicitudes por minuto                                                  |
| `BOOKING_MAX_DURATION_MINUTES` | `0`         | Duración máxima de una reserva; `0` es sin máximo, si no múltiplo de 30 |

La base de Docker usa `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` y `POSTGRES_PORT` (por defecto `fontanella` y `5432`). Con una configuración inválida la API no inicia e informa qué variable falla.

## Usuarios de demostración

El login es simulado y sin contraseñas: la pantalla de inicio lista los usuarios y se entra eligiendo uno. La API emite un JWT en una cookie con el identificador del usuario; la empresa y el rol se leen de la base en cada solicitud, nunca de los datos que envía el cliente.

| Usuario    | Empresa             | Rol en la historia de demostración |
| ---------- | ------------------- | ---------------------------------- |
| Ana Torres | Atlas Consulting    | Cliente top (más horas reservadas) |
| Bruno Diaz | Brightline Studio   | Cliente en caída                   |
| Carla Ruiz | Cedar Legal         | Cliente en caída y de bajo uso     |
| Diego Paz  | Driftwood Logistics | Cliente con alta cancelación       |
| Admin      | (Fontanella)        | Administrador                      |

El catálogo tiene dos instalaciones: Downtown (Focus, Studio, Boardroom) y Riverside (Harbor, Lighthouse). La historia de reservas pasadas alimenta las métricas desde el primer arranque.

## Funcionalidades

### Empresa cliente

- **Reservar desde la grilla del día:** elegir fecha e instalación y ver cada sala con sus bloques de 30 minutos (libre, ocupado, bloqueado, propio, pasado); las reservas de otras empresas se ven como ocupadas, sin datos.
  - Con mouse: clic en un bloque libre (30 minutos) o arrastrar para elegir un rango.
  - En pantalla táctil: tocar un bloque libre abre el formulario y el fin se elige allí.
- **Mis reservas:** próximas, canceladas (con quién canceló y el motivo) e historial, con paginación.
- **Cancelar** una reserva propia, con confirmación, solo antes de su inicio. La sala queda libre de inmediato.

### Administrador

- **Reservas globales** de todas las empresas, con filtros por fecha, instalación, sala, empresa, estado (Confirmada, Realizada, Cancelada) y tipo.
- **Cancelar con motivo** cualquier reserva o bloqueo antes de su inicio; el cliente ve el motivo.
- **Bloquear salas** por reunión interna, mantenimiento, reparación u otro motivo, solo en horarios libres.
- **Empresas:** alta por nombre y baja lógica con vista previa de las reservas futuras que se cancelarán.
- **Métricas** para un período: ocupación por sala e instalación, heatmap por día hábil y franja de 30 minutos, uso por empresa (horas, reservas, cancelaciones), segmentos de clientes con acción sugerida y una sugerencia cruzada: ofrecer a los clientes de bajo uso las franjas de menor ocupación. La API documenta estos endpoints en Swagger (`/api/v1/admin/metrics/*`).

| Segmento         | Criterio                                          | Acción sugerida                        |
| ---------------- | ------------------------------------------------- | -------------------------------------- |
| Top              | Entre el 25 % de empresas con más horas           | Descuento por fidelidad                |
| En caída         | Horas actuales ≤ 70 % de las del período anterior | Promoción de retención                 |
| Bajo uso         | Menos del 25 % del promedio de horas              | Incentivo de reactivación              |
| Alta cancelación | Al menos 4 reservas y 25 % o más canceladas       | Revisión de la política de cancelación |

## Tests

| Comando                                            | Qué ejecuta                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `pnpm test`                                        | Vitest en todo el monorepo. La API usa Testcontainers: levanta un PostgreSQL propio por corrida (requiere Docker). |
| `pnpm e2e`                                         | Playwright. Crea la base `fontanella_e2e` en el contenedor `db`, levanta la API y la interfaz en puertos propios.  |
| `E2E_BASE_URL=http://localhost:8080 pnpm e2e`      | Los mismos E2E contra el stack de Docker ya levantado.                                                             |
| `pnpm lint`, `pnpm format:check`, `pnpm typecheck` | ESLint, Prettier y TypeScript.                                                                                     |

- `pnpm e2e` requiere la base de desarrollo levantada (`pnpm db:up`). Las sesiones de los usuarios se inician una vez en el proyecto `setup` y se reutilizan en el resto.
- Los E2E crean y cancelan reservas. Para repetirlos contra el stack de Docker, primero hay que recrearlo con `pnpm stack:down` y `pnpm stack:up`; `pnpm e2e` recrea su propia base en cada corrida.
- Los tests de integración cubren las garantías críticas contra PostgreSQL real: reservas simultáneas (solo una gana), aislamiento entre empresas, tiempo de preparación, baja de empresas y métricas.
- CI (`.github/workflows/ci.yml`) ejecuta lint, formato, typecheck y tests en cada pull request y en cada push a `main`.

## Arquitectura en breve

```
apps/api         API REST (Fastify), prefijo /api/v1
apps/web         Interfaz (React + Vite)
packages/shared  Schemas Zod, tipos y códigos de error compartidos
openspec/specs   Especificación del comportamiento, una por capacidad
```

El backend se organiza por funcionalidad (`modules/bookings`, `rooms`, `companies`, `metrics`, `auth`). Solo `bookings`, donde está el dominio, separa capas: `domain` (reglas puras), `application` (casos de uso), `infrastructure` (repositorio Kysely) y `http` (rutas). Los módulos de lectura no agregan capas.

| Elección                                             | Motivo                                                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| PostgreSQL con _exclusion constraint_ (`btree_gist`) | La base rechaza de forma atómica dos reservas superpuestas; evita la carrera de "consultar y luego insertar". |
| Fastify                                              | Validación y documentación OpenAPI generadas desde los mismos schemas.                                        |
| Kysely                                               | SQL tipado y explícito, necesario para rangos de tiempo y consultas de métricas.                              |
| Zod en `packages/shared`                             | Un único contrato para la API y la interfaz.                                                                  |
| Mantine, TanStack Query, React Router                | Componentes accesibles, cache e invalidación de datos del servidor, rutas por rol.                            |
| OpenSpec (SDD) + TDD                                 | Cada funcionalidad parte de una spec con escenarios que se convierten en tests.                               |

El comportamiento detallado está en [`openspec/specs`](openspec/specs).

## Decisiones y supuestos

- **Horario de atención:** lunes a viernes de 08:00 a 20:00. Define también las horas disponibles para la ocupación. Los feriados no se contemplan.
- **Bloques de 30 minutos**, intervalos `[inicio, fin)`: una reserva de 10:00 a 11:00 y otra de 11:00 a 12:00 no se superponen.
- **Duración:** mínimo 30 minutos y dentro del mismo día. Sin máximo por defecto, para permitir capacitaciones y eventos de día completo; el tope es una decisión comercial y se configura con `BOOKING_MAX_DURATION_MINUTES`.
- **Anticipación:** no se reserva en el pasado y como máximo 90 días hacia adelante.
- **Zona horaria:** se almacena en UTC y se muestra en hora de Argentina (`America/Argentina/Buenos_Aires`); todas las salas están en la misma zona.
- **Tiempo de preparación entre reservas:** cada sala tiene `buffer_minutes` (0 por defecto, se configura en el seed). Activarlo es una decisión comercial: mejora el servicio en eventos a cambio de capacidad vendible.
- **Cancelación:** solo antes del inicio, tanto para el cliente como para el administrador; es lógica y conserva el dato para las métricas. El administrador debe indicar un motivo.
- **Bloqueos del administrador:** solo sobre horarios libres, hasta 12 horas; los clientes los ven como no disponibles y no cuentan en la ocupación.
- **Baja de empresas:** lógica; cancela sus reservas futuras en la misma transacción y conserva su historial en las métricas. Sus tokens vigentes dejan de ser válidos.
- **Aislamiento:** acceder a una reserva de otra empresa responde `404`, para no revelar que existe.
- **Login simulado** sin contraseñas; en producción se reemplaza por un proveedor de identidad. El alta de una empresa crea un usuario de demostración para poder entrar con ella.
- **Pagos y facturación** no forman parte del enunciado y no se implementan.
- **Despliegue:** no se realiza; ejecución local con Docker.

## Limitaciones conocidas y mejoras

Limitaciones:

- La imagen de la API es más grande de lo necesario: incluye `tsx` y las dependencias de desarrollo porque no hay paso de compilación.
- Detrás de Nginx la API no confía en el proxy (`trustProxy`), por lo que todas las solicitudes comparten un mismo límite de tasa.
- La cookie `Secure` exige `localhost` o TLS.
- El filtro por empresa del listado global ofrece solo empresas activas.
- En pantallas táctiles no se arrastra para elegir un rango; el fin se elige en el formulario.
- Las salas y el tiempo de preparación se cargan por seed; no hay interfaz para editarlos.

Mejoras para una próxima versión:

- Notificación por mail al cliente cuando el administrador cancela su reserva o da de baja a la empresa.
- Autenticación real con un proveedor de identidad (por ejemplo, Microsoft Entra ID).
- Edición de empresas y alta, baja y modificación de salas desde la interfaz.
- Duración máxima por sala o por empresa.
- Motor de promociones real (cupones, descuentos aplicados en la reserva).
- `Idempotency-Key` en la creación de reservas para evitar duplicados por reintentos.
- Row Level Security de PostgreSQL como segunda barrera de aislamiento.
- _Materialized views_ para las métricas si crece el volumen de datos.
- Analytics de producto para medir el funnel de reserva y los conflictos.

## Uso de inteligencia artificial

### Herramientas

- **Claude Code** (modelos Claude Opus, Sonnet y Haiku según la tarea) como agente de programación.
- **OpenSpec** para el desarrollo guiado por especificaciones: cada funcionalidad tiene propuesta, spec con escenarios, design y tareas.
- **Engram** (memoria entre sesiones), **Context7** (documentación actualizada de las librerías) y **CodeGraph** (índice del código para navegar y medir impacto).
- **Skills** de React 19, TypeScript, Zod 4, Playwright y diseño de interfaces, revisadas antes de instalarlas.

### Forma de trabajo

- **Rol de la IA:** para cada decisión propuso alternativas técnicas, riesgos y casos borde, con sus ventajas y desventajas. Cada propuesta se evaluó contra los requisitos del enunciado y del negocio: la mayoría se adoptó y algunas se descartaron por motivos concretos, que se detallan abajo.
- **Desarrollo guiado por especificaciones (SDD) con OpenSpec:** para cada funcionalidad, el agente generó un borrador de propuesta, especificaciones con escenarios, design y tareas. Los borradores se revisaron y se ajustaron antes de implementar. Después de implementar se revisó el código y se probó el resultado en el navegador, en escritorio y en teléfono, y se pidieron correcciones cuando algo no cumplía lo esperado.
- **TDD:** cada escenario se convirtió en un test escrito antes del código, que primero se ve fallar (RED, registrado en las tareas de OpenSpec) y después pasa con la implementación. Ningún commit tiene tests en rojo, y cada commit se hizo después de revisarlo.

### Tareas delegadas

- Análisis de alternativas técnicas con fuentes: base de datos, librerías, licencias y estado de mantenimiento.
- Borradores de las especificaciones, los designs y las tareas de OpenSpec.
- Implementación con TDD del backend, la interfaz y los tests unitarios, de integración y E2E.
- Prototipos de diseño con datos reales, revisión visual con capturas en escritorio y en teléfono, el stack de Docker y una revisión final del código.

### Cambios sobre las propuestas

- **Segmentación de clientes:** la propuesta inicial era un ranking de los que más reservan. Se amplió para incentivar también a los de bajo uso, en caída o con alta cancelación, con una sugerencia cruzada: ofrecerles las franjas de baja ocupación.
- **Tiempo de preparación entre reservas:** la IA propuso activarlo y se descartó, porque es tiempo que no se vende y por lo tanto es una decisión comercial. Quedó implementado en 0, listo para activarse por sala.
- **Alcance del administrador:** la inhabilitación de clientes se reemplazó por una baja con vista previa de las reservas que se cancelan, y se agregaron el alta de empresas, los bloqueos de sala y la cancelación con motivo.
- **Cancelar reservas que ya empezaron:** el primer diseño del administrador lo permitía. Se definió que una reserva que empezó cuenta como cumplida, para el cliente y para el administrador, y la API pasó a rechazarlo.
- **Bloqueos de sala:** el formulario ofrecía horarios pasados y ocupados. Ahora solo ofrece los horarios libres reales.
- **Experiencia de uso:** sin desplazamiento horizontal del contenido en un teléfono (una sala por vez en la grilla), un estado "Realizada" para las reservas que ya empezaron y las notas de los bloqueos visibles en el listado.

### Sugerencias de la IA

**Adoptadas:**

- PostgreSQL con un _exclusion constraint_, para que la base garantice que no haya reservas superpuestas, incluso simultáneas.
- Baja lógica de empresas, para no perder el historial de las métricas, y verificar en cada solicitud que la empresa siga activa, para que un token emitido antes de la baja deje de servir.
- La tabla de instalaciones, que surgió de releer el enunciado, y la de usuarios, para auditar quién reserva y quién cancela.
- Kysely, Fastify, Vitest con Testcontainers y Mantine, después de compararlas con alternativas, datos y fuentes.
- E2E por flujo crítico, historia de demostración para que las métricas no arranquen vacías, Swagger y CI.

**Descartadas, y por qué:**

- **Commitear los tests en rojo para mostrar el TDD:** todo commit debe pasar los tests; el RED se registra en las tareas.
- **La regla de la skill de React de no memoizar nunca:** se reemplazó por una guía de memoización justificada, y se agregó evitar `useEffect` salvo que sea necesario.
- **Desplazamiento horizontal de la grilla en mobile:** se optó por mostrar una sala por vez.
- **Subir el límite de inicios de sesión de la API para los E2E:** se optó por reutilizar las sesiones, con dos inicios de sesión en toda la suite.

El registro completo está en [`docs/ai-usage.md`](docs/ai-usage.md), y las decisiones técnicas con sus alternativas y costos, en [`docs/decisions.md`](docs/decisions.md).
