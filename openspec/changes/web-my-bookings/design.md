# Design

## Context

- `GET /api/v1/bookings` filtra por `status`, `from`, `to`, pagina con `page` y `pageSize` (máximo 100) y ordena por inicio ascendente; cada reserva trae sala, instalación y `cancellation`. `POST /api/v1/bookings/:id/cancel` responde `200`, `409 BOOKING_ALREADY_CANCELLED`, `422 BOOKING_ALREADY_STARTED` o `404` (spec `client-bookings`).
- La grilla ya consulta las reservas propias del día con `useOwnBookings` (`['own-bookings', fecha]`) y arma los tramos con `buildSegments`, que hoy relaciona los bloques `own` con una reserva por su horario, sin conservar el identificador.
- `/my-bookings` renderiza `PlaceholderPage`.

## Goals / Non-Goals

**Goals:**

- Una sola implementación de la cancelación (diálogo de confirmación, mutación, mensajes e invalidaciones) usada desde la página y desde la grilla.
- La vista y la página elegidas viven en la URL, para que recargar mantenga el estado.

**Non-Goals:**

- Historial de reservas pasadas.
- Cambios en la API.

## Decisions

### 1. Página y consultas

`MyBookingsPage` con un `SegmentedControl` "Próximas" / "Canceladas" y `Pagination` de Mantine. La URL guarda `view` (`upcoming` por defecto o `cancelled`) y `page`. `useMyBookings(view, page)` consulta:

- Próximas: `status=confirmed&from=<hoy en Argentina>&page&pageSize=20`.
- Canceladas: `status=cancelled&page&pageSize=20`.

Clave `['my-bookings', view, page]` con `placeholderData: keepPreviousData` para que la lista no salte al cambiar de página.

### 2. Cancelación compartida

- `useCancelBooking` es la mutación sobre `POST /bookings/:id/cancel`. Con éxito muestra la notificación "Reserva cancelada" con "<Sala> vuelve a estar disponible de HH:MM a HH:MM."; con error usa `notifyError` (salvo `401`, que ya maneja la sesión). En ambos casos invalida `['my-bookings']`, `['own-bookings']` y `['availability']`.
- `CancelBookingDialog` es un `Modal` con la sala, la instalación, la fecha y el horario, y los botones "Volver" y "Cancelar reserva" (este último en rojo y con estado de carga).
- Una reserva "ya empezó" si su inicio es anterior o igual a la hora actual del navegador; solo oculta la acción. La regla la garantiza la API con la hora del servidor (D17, capa 7).

### 3. Tramos propios como botones

`BookingRange` suma `id` opcional y `buildSegments` lo conserva en el segmento (`bookingId`). Los tramos `own` con `bookingId` se renderizan como `<button>` con `aria-label` "Tu reserva, <sala>, de HH:MM a HH:MM" y abren `BookingDetailDialog`, que muestra el detalle y, si no empezó, el botón que abre `CancelBookingDialog`. Los tramos `own` sin reserva conocida siguen siendo `<div>`.

- *Alternativa:* enlazar el tramo a `/my-bookings`. Se descarta: obliga a buscar la reserva en otra pantalla para cancelarla y no muestra el bloque liberándose en la grilla.

### 4. Tests

- Componentes con MSW: listado de próximas, vacío, canceladas por empresa y por administración, paginación, cancelación con confirmación, "Volver", reserva ya empezada (con `vi.setSystemTime`), `409` y cancelación desde la grilla.
- E2E: reservar desde la grilla, cancelar desde "Mis reservas" y volver a la grilla para ver el bloque libre.

## Risks / Trade-offs

- [Reloj del navegador adelantado o atrasado] → Solo cambia si se muestra la acción; si el cliente intenta cancelar una reserva que ya empezó, la API responde `422 BOOKING_ALREADY_STARTED` con su mensaje.
- [Una reserva del día que ya terminó aparece en "Próximas"] → El filtro `from` es por fecha; se muestra sin la acción de cancelar. Separar "En curso" o "Finalizada" queda como mejora junto con el historial.
