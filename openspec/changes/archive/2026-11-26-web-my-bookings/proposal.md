# Proposal

## Why

El enunciado pide que las empresas puedan consultar y cancelar sus propias reservas, y señala un problema concreto del proceso actual: cuando una reunión se cancela, no siempre queda claro que la sala volvió a estar disponible. La API ya resuelve el listado y la cancelación (change 9), pero la interfaz todavía muestra una página provisional en "Mis reservas".

## What Changes

- **Página "Mis reservas"** (`/my-bookings`): las reservas de la empresa en tres vistas, "Próximas" (confirmadas desde hoy), "Historial" (confirmadas ya realizadas) y "Canceladas", con fecha, horario, sala e instalación; paginación cuando hay más de 20. El historial y las canceladas se muestran de la más reciente a la más antigua.
- **Orden del listado en la API:** `GET /api/v1/bookings` acepta `order=asc|desc` (por defecto `asc`, sin cambio para los clientes actuales), necesario para mostrar primero lo más reciente.
- **Reservas canceladas:** indican si las canceló la empresa o la administración y, cuando existe, el motivo.
- **Cancelar una reserva:** acción en cada reserva próxima que todavía no empezó, con confirmación previa. Al cancelar se informa "Reserva cancelada" y que la sala vuelve a estar disponible en ese horario; el listado y la grilla de disponibilidad se actualizan.
- **Cancelar desde la grilla:** cada tramo "Tu reserva" de la grilla abre el detalle de esa reserva con la misma acción de cancelar, de modo que el bloque se ve libre de inmediato.
- **Rechazos:** si la reserva ya empezó o ya fue cancelada (por ejemplo, desde otra pestaña), se muestra el mensaje traducido y se actualizan los datos.
- **E2E:** reservar, cancelar desde "Mis reservas" y comprobar que el horario vuelve a estar libre en la grilla.

## Capabilities

### New Capabilities

- `web-my-bookings`: consulta de las reservas propias y su cancelación desde la interfaz del cliente.

### Modified Capabilities

- `web-booking`: los tramos de reservas propias de la grilla abren su detalle con la opción de cancelar.
- `client-bookings`: el listado acepta el parámetro `order`.

## Impact

- **Código:** `apps/api` (parámetro `order` en el schema compartido, la ruta y el repositorio) y `apps/web` (página de reservas propias, diálogo de cancelación compartido, tramos propios de la grilla como botones, invalidación de consultas) y un E2E nuevo.
- **Fuera de alcance:** edición de reservas.
