# Spec Delta

## MODIFIED Requirements

### Requirement: Formulario de reserva

Al elegir un bloque libre, la interfaz SHALL abrir un formulario con la instalación, la sala, la fecha y el inicio precargados. El fin SHALL elegirse entre los horarios posibles: desde 30 minutos después del inicio, sin incluir bloques que no estén libres, hasta el cierre del día y, si hay una duración máxima configurada (`GET /api/v1/booking-rules`), sin superarla. El valor inicial del fin SHALL ser 30 minutos después del inicio, o el final del rango cuando el formulario se abre desde un arrastre.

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

## ADDED Requirements

### Requirement: Selección arrastrando

Al presionar sobre un bloque libre y arrastrar sobre bloques libres de la misma sala, la grilla SHALL marcar los bloques del rango mientras se arrastra y, al soltar, SHALL abrir el formulario con el inicio en el primer bloque y el fin al final del último. El rango SHALL NOT incluir bloques que no estén libres, bloques de otra sala ni superar la duración máxima configurada. Un clic sin arrastrar SHALL abrir el formulario con 30 minutos.

#### Scenario: Arrastrar hacia abajo

- **WHEN** el cliente presiona en Boardroom a las 08:30, arrastra hasta el bloque de las 15:30 y suelta
- **THEN** el formulario se abre con inicio 08:30 y fin 16:00

#### Scenario: Arrastrar hacia arriba

- **WHEN** el cliente presiona en Boardroom a las 12:00, arrastra hasta el bloque de las 10:00 y suelta
- **THEN** el formulario se abre con inicio 10:00 y fin 12:30

#### Scenario: Bloque no libre en el camino

- **WHEN** Boardroom está ocupada a las 11:00 y el cliente presiona a las 09:00 y arrastra hasta las 13:00
- **THEN** el rango se detiene en el bloque de las 10:30 y el formulario se abre con fin 11:00

#### Scenario: Duración máxima

- **WHEN** el máximo configurado es de 120 minutos y el cliente presiona a las 08:00 y arrastra hasta las 12:00
- **THEN** el formulario se abre con fin 10:00

#### Scenario: Otra sala

- **WHEN** el cliente presiona en Boardroom a las 09:00 y arrastra hasta un bloque de Focus
- **THEN** el rango sigue siendo solo de Boardroom

#### Scenario: Cancelar el arrastre con Escape

- **WHEN** el cliente está arrastrando y presiona Escape antes de soltar
- **THEN** la selección se descarta y no se abre el formulario
