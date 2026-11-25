# Design

## Context

El módulo `bookings` tiene dos puertos (`BookingRepository` con `create` y `CompanyBookingRepository` con consultas y cancelación por empresa), los casos de uso `createBooking` y `cancelBooking`, la regla `assertCancellable`, el adaptador `KyselyBookingRepository` y las rutas de cliente con `toHttpError`. El nivel de acceso `admin` ya responde `403` a los clientes (change 5). D12 define que el administrador cancela con motivo obligatorio, incluso reservas iniciadas, y D16 deja el motivo obligatorio como regla de dominio.

## Goals / Non-Goals

**Goals:**

- Reutilizar el adaptador y la traducción de errores existentes, separando las operaciones del administrador en un puerto propio.
- Que el motivo obligatorio sea una regla de dominio probada, no solo una validación de schema.

**Non-Goals:**

- Edición de reservas por el administrador.
- Notificación al cliente (fuera de alcance según D12).

## Decisions

### 1. Puerto `AdminBookingRepository`

```ts
interface AdminBookingRepository {
  findById(bookingId): Promise<AdminBookingDetail | undefined>;
  listAll(filters: AdminBookingFilters): Promise<{ items: AdminBookingDetail[]; total: number }>;
  cancelAsAdmin(bookingId, adminUserId, reason, now): Promise<AdminBookingDetail | undefined>;
}
```

Sin `companyId`: es el único puerto que no filtra por empresa, y solo lo usan rutas `admin`. `AdminBookingDetail` incluye empresa, tipo, tipo de bloqueo, notas, creador y quién canceló con su rol. `KyselyBookingRepository` implementa los tres puertos.

### 2. Regla del motivo en el dominio

`normalizeCancellationReason(reason)` recorta espacios y lanza `CancellationReasonRequiredError` si queda vacío o falta. El schema del body acepta `reason` opcional con máximo 500 caracteres: así un motivo ausente llega al dominio y responde `CANCELLATION_REASON_REQUIRED` (D12), mientras que uno demasiado largo es un error de formato (`VALIDATION_ERROR`).

### 3. Caso de uso `cancelBookingAsAdmin`

1. Normaliza el motivo (antes de tocar la base).
2. `findById`; si no existe → `BookingNotFoundError`.
3. Si está cancelada → `BookingAlreadyCancelledError`. No hay regla de inicio: el administrador puede cancelar reservas iniciadas (D12).
4. `cancelAsAdmin` con `UPDATE ... WHERE id AND status = 'confirmed'`; sin filas → relectura y misma verificación (como en el change 9).

### 4. Listado

`adminListBookingsQuerySchema` agrega a los filtros del cliente `companyId`, `roomId`, `facilityId` (`z.uuid()`) y `type`. Los campos y las validaciones de rango compartidos se extraen a un helper en `packages/shared` para no duplicar los `refine`. El adaptador une `rooms`, `facilities`, `companies` (left join, los bloqueos no tienen empresa), `users` como creador y `users` como quien canceló.

### 5. Errores y rutas

`CancellationReasonRequiredError` → `400 CANCELLATION_REASON_REQUIRED`, agregado a `toHttpError`. Las rutas viven en `modules/bookings/http/admin-booking.routes.ts`, registradas con prefijo `/api/v1/admin`, nivel `admin`.

## Risks / Trade-offs

- [Un puerto sin filtro de empresa] → Solo se inyecta en las rutas `admin`; el test de niveles declarados verifica que ambas rutas sean `admin`.
- [Motivo visible para el cliente] → El motivo se devuelve al cliente tal cual (D12); se limita a 500 caracteres.

## Migration Plan

Sin migraciones ni variables nuevas.
