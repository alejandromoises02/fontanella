# Proposal

## Why

Hoy una reserva puede durar como máximo 8 horas (D11). Ese tope es una decisión comercial que corresponde al cliente, no al desarrollador, igual que el tiempo de preparación entre reservas (`buffer_minutes`). El desarrollador decidió que las empresas puedan reservar una sala el día completo y que el sistema deje listo un tope configurable, desactivado por defecto.

## What Changes

- **Duración máxima configurable de forma global:** variable de entorno de la API `BOOKING_MAX_DURATION_MINUTES`. El valor `0` (por defecto) significa sin límite: una reserva puede durar todo el horario de atención (08:00 a 20:00). Un valor mayor que `0` debe ser múltiplo de 30 y fija el máximo; la API no inicia con un valor inválido.
- **Reglas de reserva:** se mantienen el mínimo de 30 minutos, el mismo día y el horario de atención; el máximo pasa a ser el configurado. **BREAKING** respecto del comportamiento actual: sin configurar, una reserva de más de 8 horas ahora se acepta.
- **Consulta del máximo:** nuevo endpoint `GET /api/v1/booking-rules` (requiere sesión) que devuelve `{ maxDurationMinutes }`, con `null` cuando no hay límite. La disponibilidad no cambia: su spec exige que contenga solo salas, bloques y estados.
- **Interfaz:** el formulario de reserva ofrece fines hasta el cierre del día o hasta el máximo configurado; el mensaje de `INVALID_DURATION` deja de mencionar las 8 horas.
- **Tramos en la grilla** (pedido del desarrollador al probar el formulario): cada reserva propia se ve como un único tramo con su horario, de modo que dos reservas consecutivas se distinguen; los bloques ocupados, bloqueados o pasados consecutivos se agrupan en un tramo con su horario. Las reservas propias se obtienen de `GET /api/v1/bookings` de la fecha, que ya existe; la disponibilidad no cambia.
- **Bloqueos:** sin cambios; siguen limitados a 12 horas, que cubren el día completo.
- **Documentación:** D11 registra el mecanismo como desarrollado y desactivado, a decisión del cliente.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `booking-rules`: la duración máxima pasa de 8 horas fijas a un valor global configurable, sin límite por defecto; se agrega la consulta del máximo vigente.
- `web-booking`: el formulario de reserva limita los fines con el máximo configurado en lugar de 8 horas, y la grilla muestra tramos con su horario.

## Impact

- **API:** `shared/config.ts` (nueva variable validada), `booking-rules.ts` (máximo opcional), `create-booking.ts`, `app.ts` y una ruta nueva para `booking-rules`, documentada en Swagger.
- **Compartido:** schema de la respuesta de `GET /booking-rules` en `packages/shared`.
- **Web:** consulta de las reglas, `endOptions` con el máximo opcional y el texto de `INVALID_DURATION`.
- **Configuración:** `.env.example` documenta la variable con valor `0` (el desarrollador agrega la línea; el agente no edita archivos `.env*`).
- **Sin cambios de esquema ni de datos.**
