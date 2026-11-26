# Spec Delta

## ADDED Requirements

### Requirement: Página de reserva en pantalla angosta

En una ventana de menos de 768 px de ancho, los campos Fecha e Instalación SHALL apilarse y ocupar todo el ancho del contenido, con el mismo ancho entre sí. La página SHALL NOT desbordarse horizontalmente.

#### Scenario: Campos apilados

- **WHEN** un cliente con una ventana de 390 px abre `/`
- **THEN** el campo Instalación aparece debajo del campo Fecha y ambos tienen el mismo ancho
- **AND** el ancho del documento no supera el de la ventana

### Requirement: Una sala por vez en pantalla angosta

En una ventana de menos de 768 px de ancho, la grilla SHALL mostrar una sola sala a todo el ancho, con una pestaña por sala de la instalación (imagen, nombre y capacidad) para elegirla. La primera sala SHALL estar elegida al abrir la instalación, y la sala elegida SHALL mantenerse al cambiar de fecha. El contenido de la grilla SHALL NOT desplazarse horizontalmente. En pantallas de 768 px o más, la grilla SHALL seguir mostrando todas las salas.

#### Scenario: Elegir otra sala

- **WHEN** un cliente con una ventana de 390 px ve la grilla de "Downtown" y elige la pestaña "Focus"
- **THEN** la grilla muestra solo los bloques de Focus y la pestaña "Focus" queda marcada

#### Scenario: Sala por defecto

- **WHEN** un cliente con una ventana de 390 px abre la instalación "Riverside"
- **THEN** la pestaña de la primera sala de "Riverside" está marcada y la grilla muestra esa sala

#### Scenario: Cambio de fecha

- **WHEN** el cliente tiene elegida la pestaña "Focus" y cambia la fecha
- **THEN** la grilla de la nueva fecha sigue mostrando Focus

### Requirement: Selección táctil

Tocar un bloque libre con el dedo SHALL abrir el formulario de reserva con inicio en ese bloque y 30 minutos de duración; el fin se SHALL elegir en el formulario. Empezar un gesto con el dedo sobre la grilla SHALL desplazar la página y SHALL NOT marcar un rango.

#### Scenario: Tocar un bloque libre

- **WHEN** un cliente con pantalla táctil toca el bloque de las 11:00 de Focus
- **THEN** el formulario se abre con inicio 11:00 y fin 11:30

#### Scenario: Desplazar sobre la grilla

- **WHEN** el cliente apoya el dedo sobre un bloque libre y lo desliza hacia arriba
- **THEN** la página se desplaza y no se abre el formulario

## MODIFIED Requirements

### Requirement: Selección arrastrando

Al presionar con el mouse sobre un bloque libre y arrastrar sobre bloques libres de la misma sala, la grilla SHALL marcar los bloques del rango mientras se arrastra y, al soltar, SHALL abrir el formulario con el inicio en el primer bloque y el fin al final del último. El rango SHALL NOT incluir bloques que no estén libres, bloques de otra sala ni superar la duración máxima configurada. Un clic sin arrastrar SHALL abrir el formulario con 30 minutos. Con el dedo no se arrastra (ver "Selección táctil").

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
