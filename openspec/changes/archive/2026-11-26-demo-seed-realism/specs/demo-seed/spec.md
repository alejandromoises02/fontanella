# Spec Delta

## ADDED Requirements

### Requirement: Volumen realista de la historia

La historia SHALL tener, por empresa y por semana, entre 2 y 5 reservas para Atlas, Brightline y Driftwood mientras están activas, y como máximo 3 para Cedar. Las empresas sin patrón de cancelación (Atlas, Brightline y Cedar) SHALL tener como máximo 2 reservas canceladas en toda la historia, y al menos una entre las tres.

#### Scenario: Reservas por semana

- **WHEN** se genera la historia
- **THEN** ninguna empresa tiene más de 5 reservas en una semana
- **AND** Atlas tiene al menos 2 reservas en cada una de las 12 semanas

#### Scenario: Cancelaciones de ejemplo

- **WHEN** se genera la historia
- **THEN** Atlas, Brightline y Cedar tienen como máximo 2 reservas canceladas cada una
- **AND** entre las tres tienen al menos una reserva cancelada
