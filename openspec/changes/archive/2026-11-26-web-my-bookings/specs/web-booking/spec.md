# Spec Delta

## ADDED Requirements

### Requirement: Detalle de una reserva propia desde la grilla

Cada tramo "Tu reserva" de la grilla SHALL poder elegirse con el mouse o el teclado y SHALL abrir el detalle de esa reserva (sala, instalación, fecha y horario). Si la reserva todavía no empezó, el detalle SHALL ofrecer "Cancelar reserva", con la misma confirmación y el mismo resultado que en "Mis reservas"; al cancelar, el tramo SHALL verse libre.

#### Scenario: Cancelar desde la grilla

- **WHEN** el cliente elige el tramo "Tu reserva" de Boardroom de 10:00 a 11:00, elige "Cancelar reserva" y confirma
- **THEN** la interfaz muestra "Reserva cancelada"
- **AND** la grilla vuelve a consultarse y los bloques de 10:00 y 10:30 de Boardroom se pueden elegir

#### Scenario: Tramo propio sin reserva conocida

- **WHEN** la consulta de las reservas propias falló y la grilla agrupó bloques `own` sin una reserva asociada
- **THEN** el tramo "Tu reserva" se muestra, pero no se puede elegir
