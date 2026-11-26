# demo-seed Specification

## Purpose

Define el contenido mínimo con el que se carga la base para usar y demostrar el sistema, y garantiza que la carga pueda repetirse sin duplicar ni romper datos.

## Requirements

### Requirement: Instalaciones y salas de demostración

El seed SHALL crear al menos dos instalaciones, cada una con al menos dos salas de capacidades distintas. Todas las salas SHALL quedar con tiempo de preparación `0`.

#### Scenario: Catálogo de salas cargado

- **WHEN** se ejecuta el seed sobre una base migrada y vacía
- **THEN** existen al menos dos instalaciones
- **AND** cada instalación tiene al menos dos salas con capacidades distintas
- **AND** todas las salas tienen tiempo de preparación `0`

### Requirement: Empresas y usuarios de demostración

El seed SHALL crear al menos cuatro empresas activas, exactamente un usuario `client` por cada una de ellas y exactamente un usuario `admin`.

#### Scenario: Usuarios disponibles para el login de demostración

- **WHEN** se ejecuta el seed sobre una base migrada y vacía
- **THEN** existen al menos cuatro empresas activas
- **AND** cada empresa tiene exactamente un usuario `client`
- **AND** existe exactamente un usuario `admin`

### Requirement: Seed repetible

Ejecutar el seed más de una vez SHALL dejar la base con el mismo contenido que una única ejecución, sin errores ni registros duplicados, y SHALL conservar los identificadores existentes.

#### Scenario: Segunda ejecución del seed

- **WHEN** se ejecuta el seed dos veces seguidas
- **THEN** la segunda ejecución termina sin error
- **AND** la cantidad de instalaciones, salas, empresas y usuarios es la misma que tras la primera
- **AND** los identificadores de los registros no cambian

### Requirement: Historia de reservas de demostración

El seed SHALL cargar reservas y bloqueos de las 12 semanas anteriores a la fecha en que se ejecuta, solo en días hábiles y terminando antes del inicio del día de la ejecución. Cada registro SHALL cumplir las reglas de horario de las reservas, salvo la de no estar en el pasado, y ningún par de registros confirmados de una misma sala SHALL superponerse.

#### Scenario: Historia relativa a la fecha de ejecución

- **WHEN** se ejecuta el seed sobre una base migrada y vacía
- **THEN** hay reservas en cada una de las 12 semanas anteriores
- **AND** ninguna reserva ni bloqueo de la historia empieza el día de la ejecución o después

#### Scenario: Registros válidos

- **WHEN** se revisan los registros de la historia
- **THEN** todos caen en días hábiles, entre 08:00 y 20:00, en bloques de 30 minutos y con una duración de 30 minutos a 8 horas

#### Scenario: Bloqueos de mantenimiento

- **WHEN** se revisan los registros de la historia
- **THEN** cada instalación tiene al menos un bloqueo de tipo `maintenance` confirmado

### Requirement: Autoría de la historia

Cada reserva de la historia SHALL tener como creador al usuario de su empresa, y cada bloqueo, al administrador. Cada cancelación SHALL estar hecha por el usuario de la empresa antes del inicio de la reserva, sin motivo.

#### Scenario: Creadores y cancelaciones

- **WHEN** se revisan los registros de la historia
- **THEN** cada reserva fue creada por el usuario de su empresa y cada cancelada tiene `cancelled_at` anterior a su inicio y `cancelled_by_user_id` de ese usuario

### Requirement: Patrones de uso por empresa

La historia SHALL representar cada segmento de D7 con una empresa. Las horas se miden sobre reservas confirmadas; "últimas 4 semanas" son los 28 días anteriores a la ejecución y "4 semanas previas", los 28 anteriores a esos.

#### Scenario: Empresa top

- **WHEN** se suman las horas por empresa
- **THEN** `Atlas Consulting` tiene más horas que cualquier otra, tanto en las 12 semanas como en las últimas 4

#### Scenario: Empresa en caída

- **WHEN** se comparan las horas de `Brightline Studio`
- **THEN** las de las últimas 4 semanas son como máximo la mitad de las de las 4 previas

#### Scenario: Empresa inactiva

- **WHEN** se revisan las reservas de `Cedar Legal`
- **THEN** tiene reservas antes de las últimas 4 semanas y ninguna en ellas

#### Scenario: Empresa con alta cancelación

- **WHEN** se revisan las reservas de `Driftwood Logistics`
- **THEN** al menos el 30 % están canceladas

### Requirement: Franjas de baja ocupación

La historia SHALL NOT tener reservas confirmadas que ocupen la franja de 08:00 a 09:00 de ningún día ni la de los viernes desde las 16:00, para que el heatmap muestre franjas de baja ocupación.

#### Scenario: Franjas vacías

- **WHEN** se revisan las reservas confirmadas de la historia
- **THEN** ninguna ocupa tiempo entre las 08:00 y las 09:00, ni un viernes después de las 16:00

### Requirement: Historia repetible sin pisar datos reales

Ejecutar el seed otra vez SHALL reemplazar la historia que el propio seed creó por una nueva, relativa a la nueva fecha de ejecución, y SHALL NOT modificar ni borrar reservas que no creó. Un registro de la historia que se superponga con una reserva existente SHALL omitirse sin error.

#### Scenario: Segunda ejecución el mismo día

- **WHEN** se ejecuta el seed dos veces el mismo día
- **THEN** la segunda ejecución termina sin error y la historia tiene los mismos registros que tras la primera

#### Scenario: Reserva de un usuario en el pasado

- **WHEN** existe una reserva creada por un usuario que ya terminó y se vuelve a ejecutar el seed
- **THEN** esa reserva sigue existiendo sin cambios
- **AND** la historia no tiene registros que se superpongan con ella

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
