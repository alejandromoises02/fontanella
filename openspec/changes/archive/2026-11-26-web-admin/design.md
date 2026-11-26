# Design

## Context

- Las rutas `/admin`, `/admin/companies` y `/admin/metrics` existen con `RequireRole role="admin"` y `ProtectedLayout`, pero muestran `PlaceholderPage`.
- `packages/shared` ya define `adminBookingListSchema`, `adminCreateBlockRequestSchema`, `BLOCK_TYPES`, `companyListSchema`, `companyDeletionPreviewSchema` y `deletedCompanySchema`. `GET /api/v1/facilities` es `authenticated` y devuelve las instalaciones con sus salas, así que el administrador lo puede usar.
- La web ya tiene `apiRequest` con validación por schema, `notifyError` con los mensajes por código (incluidos `ROOM_NOT_AVAILABLE`, `BOOKING_ALREADY_CANCELLED`, `COMPANY_NAME_TAKEN` y `COMPANY_NOT_FOUND`), `DateField` (días hábiles entre hoy y 90 días), helpers de hora en `booking/time.ts` y `useNarrowScreen` (change `web-mobile-layout`).
- `GET /admin/bookings` limita el rango a 366 días solo cuando vienen `from` y `to` juntos.
- El prototipo aprobado está en `admin.html` (scratchpad de la sesión).

## Goals / Non-Goals

**Goals:**

- Cubrir en la interfaz los requisitos de administración del enunciado con la API existente, sin cambios de contrato.
- Reutilizar los helpers de hora, de errores y de pantalla angosta en lugar de duplicarlos.

**Non-Goals:**

- Métricas (change 19).
- Editar empresas o bloqueos, buscar por texto, o filtrar por empresas dadas de baja (el listado de empresas solo devuelve las activas).

## Decisions

### 1. Estructura

`apps/web/src/admin/bookings/` (página, filtros, tabla, lista apilada, formulario de cancelación, formulario de bloqueo y hooks) y `apps/web/src/admin/companies/` (página, alta, confirmación de baja y hooks). Las rutas reemplazan `PlaceholderPage` en "Reservas" y "Empresas"; "Métricas" sigue como marcador hasta el change 19.

### 2. Filtros en la URL

Los filtros y la página viven en los search params (`from`, `to`, `facility`, `room`, `company`, `status`, `type`, `page`), como en la página de reserva. Así se conservan al recargar y al volver desde otra sección.

- Sin `from` en la URL, se usa hoy. "Desde" se puede vaciar para ver todo el historial, y vaciarlo se guarda como `from=` (vacío) para distinguirlo del valor inicial.
- Cambiar un filtro borra `page`. Cambiar la instalación borra `room`.
- "Limpiar filtros" deja la URL sin parámetros.
- "Hasta" limita su calendario a 365 días después de "Desde", para no superar el rango de la API.
- Empresa usa `GET /api/v1/admin/companies`; Instalación y Sala usan `GET /api/v1/facilities`.
- La cantidad de filtros activos, que muestra el botón "Filtros (N)" en pantalla angosta, cuenta los parámetros distintos de los iniciales.

### 3. Hooks y caché

- `useAdminBookings(filters, page)` usa la clave `['admin-bookings', filters, page]` con `placeholderData: keepPreviousData`, igual que Mis reservas, para que no parpadee al paginar.
- Las mutaciones invalidan lo que afectan: `useCancelAdminBooking` y `useCreateBlock` invalidan `['admin-bookings']`; `useCreateCompany` invalida `['admin-companies']`; `useDeleteCompany` invalida `['admin-companies']` y `['admin-bookings']`, porque la baja cancela reservas.
- `useDeletionPreview(companyId)` es una query habilitada solo con un `companyId` elegido.
- Los errores van por `notifyError`, salvo el `401`, que ya resuelve la expiración de sesión.

### 4. Presentación

- En pantalla ancha, una `Table` de Mantine con las columnas "Fecha y horario", "Sala", "Empresa", "Estado" y la acción. En pantalla angosta (`useNarrowScreen`), una lista de registros apilados.
- Fecha corta: `jue 26/11`, con un helper nuevo `formatShortDate` en `booking/time.ts`. Fecha de alta: `2 sep 2026`.
- Tipo de bloqueo: `BLOCK_TYPE_LABELS` (`internal_meeting` "Reunión interna", `maintenance` "Mantenimiento", `repair` "Reparación", `other` "Otro").
- Estado: insignia verde "Confirmada" o gris "Cancelada". Debajo de un cancelado va el motivo o "Cancelada por <nombre>".
- La baja muestra "Se canceló 1 reserva." o "Se cancelaron N reservas.", según la cantidad.

### 5. Formulario de bloqueo

- **Sala:** `Select` con grupos por instalación, armado desde `GET /facilities`.
- **Fecha:** se reutiliza `DateField` (días hábiles entre hoy y 90 días).
- **Inicio:** de 08:00 a 19:30. **Fin:** de inicio más 30 minutos hasta 20:00. Al cambiar el inicio, si el fin elegido queda antes o igual, se reemplaza por el primer fin posible.
- **Hora:** se convierte a ISO con un helper `argentinaDateTime(date, 'HH:MM')`, que usa el offset fijo `-03:00` (Argentina no tiene horario de verano, igual que en `time.ts`).
- **Rechazos de la API** (`409`, `422`): el formulario sigue abierto con los datos elegidos.

### 6. "Cerrar sesión" en rojo

El botón del header pasa a `color="red"` con `variant="subtle"`: rojo sin fondo, para no competir con la navegación. El ítem del menú de cuenta ya era `color="red"`.

### 7. Tests

- Componentes con MSW: `test/admin-fixtures.ts` con handlers de `GET /admin/bookings` (que registra los parámetros recibidos), cancelación, bloqueos, empresas, vista previa y baja. Hay un test por escenario de los specs, con el reloj fijado.
- La pantalla angosta usa el helper `simulateNarrowScreen`.
- E2E `admin.spec.ts`:
  1. El cliente reserva el primer bloque libre del día hábil siguiente.
  2. El administrador filtra por esa empresa, cancela con el motivo "Mantenimiento de urgencia" y ve el registro cancelado con ese motivo.
  3. El cliente ve la reserva en "Canceladas" con "Cancelada por la administración" y el motivo.

### 8. Cancelación solo antes del inicio

- API: `cancelBookingAsAdmin` reemplaza su verificación propia por `assertCancellable(registro, now)` de `domain/cancellation.ts`, la misma regla del cliente (cancelada → `409`, ya empezó → `422 BOOKING_ALREADY_STARTED`), y `cancelAsAdmin` agrega `starts_at > now` a su `UPDATE` condicional, para que una carrera con el inicio no cancele un registro que acaba de empezar. Si el `UPDATE` no afecta filas, se vuelve a leer y se informa el motivo real, como hoy.
- Interfaz: "Cancelar" se ofrece cuando `status` es `confirmed` y `startsAt` es posterior a la hora actual. Si la página quedó abierta y el registro empezó mientras tanto, la API responde `422` y se muestra su mensaje traducido.

## Risks / Trade-offs

- [No se puede filtrar por una empresa dada de baja] → `GET /admin/companies` solo devuelve las activas. Sus reservas siguen en el listado sin filtro por empresa. Queda como limitación.
- [Filtros en la URL con `from=` vacío] → Es un caso especial chico. Lo cubre un test de "Desde" vacío.
- [La tabla y la lista apilada duplican la presentación] → Comparten el mismo formateo de cada registro: solo cambia el contenedor.
