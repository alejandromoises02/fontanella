# Spec Delta

## ADDED Requirements

### Requirement: Lista en pantalla angosta

En una ventana de menos de 768 px de ancho, cada reserva de `/my-bookings` SHALL mostrar sus datos apilados (fecha y horario, sala e instalación, estado y acciones), y la página SHALL NOT desbordarse horizontalmente en ninguna de sus vistas.

#### Scenario: Reserva próxima en un teléfono

- **WHEN** un cliente con una ventana de 390 px abre la vista "Próximas" con una reserva en Boardroom, Downtown
- **THEN** la fecha y el horario se ven arriba, la sala y la instalación debajo, y "Cancelar reserva" debajo de ambos
- **AND** el ancho del documento no supera el de la ventana
