# Spec Delta

## MODIFIED Requirements

### Requirement: Formulario de reserva

Al elegir un bloque libre, la interfaz SHALL abrir un formulario con la instalación, la sala, la fecha y el inicio precargados. El fin SHALL elegirse entre los horarios posibles: desde 30 minutos después del inicio, sin incluir bloques que no estén libres, hasta el cierre del día y, si hay una duración máxima configurada (`GET /api/v1/booking-rules`), sin superarla. El valor inicial del fin SHALL ser 30 minutos después del inicio.

#### Scenario: Horarios de fin posibles

- **WHEN** el cliente elige el bloque libre de las 10:00 y el siguiente bloque no libre de esa sala empieza a las 11:30
- **THEN** el formulario muestra la instalación de la sala
- **AND** el formulario ofrece como fin 10:30, 11:00 y 11:30, con 10:30 seleccionado

#### Scenario: Día completo sin máximo

- **WHEN** no hay máximo configurado y el cliente elige el bloque libre de las 08:00 en una sala libre todo el día
- **THEN** el formulario ofrece fines desde las 08:30 hasta las 20:00

#### Scenario: Máximo configurado

- **WHEN** el máximo configurado es de 240 minutos y el cliente elige el bloque libre de las 08:00 en una sala libre todo el día
- **THEN** el último fin ofrecido es las 12:00

#### Scenario: Cancelar el formulario

- **WHEN** el cliente cierra el formulario sin confirmar
- **THEN** no se envía ninguna solicitud y la grilla no cambia
