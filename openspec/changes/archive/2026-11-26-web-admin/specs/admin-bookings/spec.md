# Spec Delta

## MODIFIED Requirements

### Requirement: Cancelación por el administrador

`POST /api/v1/admin/bookings/:id/cancel` con `{ "reason" }` SHALL cancelar una reserva o bloqueo confirmado que todavía no empezó, según la hora del servidor, registrando la fecha, el administrador y el motivo, y SHALL responder `200` con el registro cancelado. La sala SHALL quedar disponible de inmediato para ese horario. Un registro que ya empezó se considera cumplido y SHALL responder `422` con código `BOOKING_ALREADY_STARTED` sin cambios, igual que en la cancelación del cliente.

#### Scenario: Cancelación con motivo

- **WHEN** el administrador cancela una reserva futura con el motivo `Mantenimiento de urgencia`
- **THEN** la respuesta es `200` con `status` `cancelled` y el motivo registrado
- **AND** el cliente de esa empresa ve la reserva cancelada por `admin` con ese motivo

#### Scenario: Reserva ya iniciada

- **WHEN** el administrador cancela una reserva que empezó hace 30 minutos
- **THEN** la respuesta es `422` con código `BOOKING_ALREADY_STARTED` y la reserva sigue confirmada

#### Scenario: Reserva inexistente

- **WHEN** el administrador cancela un identificador que no existe
- **THEN** la respuesta es `404` con código `BOOKING_NOT_FOUND`

#### Scenario: Reserva ya cancelada

- **WHEN** el administrador cancela una reserva ya cancelada
- **THEN** la respuesta es `409` con código `BOOKING_ALREADY_CANCELLED`
