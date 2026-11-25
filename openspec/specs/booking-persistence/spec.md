# booking-persistence Specification

## Purpose

Define las reglas de persistencia de reservas y bloqueos de sala, y garantiza en la base de datos que una sala nunca quede ocupada dos veces en el mismo horario.

## Requirements

### Requirement: Identificación y registro de reservas

Toda reserva o bloqueo SHALL tener un identificador UUID generado por la base y la fecha de inserción cuando no se proveen. Cada registro SHALL referenciar una sala existente y un usuario creador existente.

#### Scenario: Identificador y fecha generados

- **WHEN** se inserta una reserva sin indicar identificador ni fecha de creación
- **THEN** queda guardada con un UUID válido y la fecha y hora de inserción

#### Scenario: Sala inexistente

- **WHEN** se inserta una reserva que referencia una sala que no existe
- **THEN** la base rechaza la inserción

#### Scenario: Usuario creador inexistente

- **WHEN** se inserta una reserva que referencia un usuario creador que no existe
- **THEN** la base rechaza la inserción

### Requirement: Reserva o bloqueo

Cada registro SHALL ser de tipo `booking` o `block`. Una reserva SHALL pertenecer a una empresa existente y no tener tipo de bloqueo. Un bloqueo SHALL NOT pertenecer a una empresa y SHALL tener tipo `internal_meeting`, `maintenance`, `repair` u `other`.

#### Scenario: Reserva válida

- **WHEN** se inserta un registro `booking` con una empresa existente y sin tipo de bloqueo
- **THEN** queda guardado

#### Scenario: Bloqueo válido

- **WHEN** se inserta un registro `block` sin empresa y con tipo de bloqueo `maintenance`
- **THEN** queda guardado

#### Scenario: Tipo desconocido

- **WHEN** se inserta un registro con un tipo distinto de `booking` y `block`
- **THEN** la base rechaza la inserción

#### Scenario: Reserva sin empresa

- **WHEN** se inserta un registro `booking` sin empresa
- **THEN** la base rechaza la inserción

#### Scenario: Reserva con tipo de bloqueo

- **WHEN** se inserta un registro `booking` con tipo de bloqueo
- **THEN** la base rechaza la inserción

#### Scenario: Bloqueo con empresa

- **WHEN** se inserta un registro `block` asociado a una empresa
- **THEN** la base rechaza la inserción

#### Scenario: Tipo de bloqueo desconocido

- **WHEN** se inserta un registro `block` con tipo de bloqueo `party`
- **THEN** la base rechaza la inserción

#### Scenario: Empresa inexistente

- **WHEN** se inserta un registro `booking` que referencia una empresa que no existe
- **THEN** la base rechaza la inserción

### Requirement: Intervalo semiabierto válido

El fin de cada registro SHALL ser posterior a su inicio. El período ocupado SHALL ser el intervalo semiabierto `[inicio, fin)` y lo SHALL derivar la base de inicio y fin, sin poder desincronizarse.

#### Scenario: Fin igual o anterior al inicio

- **WHEN** se inserta un registro con fin igual o anterior a su inicio
- **THEN** la base rechaza la inserción

#### Scenario: Período ocupado derivado

- **WHEN** se inserta un registro de `10:00` a `11:00`
- **THEN** su período ocupado es `[10:00, 11:00)`

#### Scenario: Período no editable directamente

- **WHEN** se intenta insertar un registro indicando el período ocupado
- **THEN** la base rechaza la inserción

### Requirement: Tiempo de preparación aplicado por la base

Al insertar un registro, la base SHALL calcular el fin del bloqueo como el fin más el tiempo de preparación de la sala, ignorando cualquier valor provisto. El período bloqueado SHALL ser `[inicio, fin del bloqueo)`.

#### Scenario: Sala sin tiempo de preparación

- **WHEN** se inserta un registro de `10:00` a `11:00` en una sala con tiempo de preparación `0`
- **THEN** el fin del bloqueo es `11:00`

#### Scenario: Sala con tiempo de preparación

- **WHEN** se inserta un registro de `10:00` a `11:00` en una sala con tiempo de preparación `30`
- **THEN** el fin del bloqueo es `11:30`
- **AND** su período ocupado sigue siendo `[10:00, 11:00)`

#### Scenario: Valor provisto ignorado

- **WHEN** se inserta un registro de `10:00` a `11:00` indicando fin del bloqueo `15:00` en una sala con tiempo de preparación `0`
- **THEN** el fin del bloqueo es `11:00`

### Requirement: Sin solapamientos en una sala

La base SHALL rechazar un registro confirmado cuyo período bloqueado se superponga con el de otro registro confirmado de la misma sala, sean reservas o bloqueos. Los registros cancelados y los de otras salas SHALL NOT impedir la inserción.

#### Scenario: Superposición en la misma sala

- **WHEN** existe una reserva confirmada de `10:00` a `11:00` y se inserta otra de `10:30` a `11:30` en la misma sala
- **THEN** la base rechaza la inserción indicando el conflicto de horario

#### Scenario: Reserva sobre un bloqueo

- **WHEN** existe un bloqueo confirmado de `10:00` a `12:00` y se inserta una reserva de `11:00` a `11:30` en la misma sala
- **THEN** la base rechaza la inserción indicando el conflicto de horario

#### Scenario: Reservas consecutivas

- **WHEN** existe una reserva confirmada de `10:00` a `11:00` en una sala con tiempo de preparación `0` y se inserta otra de `11:00` a `12:00`
- **THEN** la nueva reserva queda guardada

#### Scenario: Dentro del tiempo de preparación

- **WHEN** existe una reserva confirmada de `10:00` a `11:00` en una sala con tiempo de preparación `30` y se inserta otra a las `11:00`
- **THEN** la base rechaza la inserción indicando el conflicto de horario

#### Scenario: Después del tiempo de preparación

- **WHEN** existe una reserva confirmada de `10:00` a `11:00` en una sala con tiempo de preparación `30` y se inserta otra a las `11:30`
- **THEN** la nueva reserva queda guardada

#### Scenario: Mismo horario en otra sala

- **WHEN** existe una reserva confirmada de `10:00` a `11:00` y se inserta otra en el mismo horario en otra sala
- **THEN** la nueva reserva queda guardada

#### Scenario: Horario de una reserva cancelada

- **WHEN** una reserva de `10:00` a `11:00` fue cancelada y se inserta otra en el mismo horario y sala
- **THEN** la nueva reserva queda guardada

### Requirement: Estado y cancelación

El estado de cada registro SHALL ser `confirmed` o `cancelled`, con `confirmed` por defecto. Un registro SHALL estar cancelado si y solo si registra la fecha de cancelación y el usuario que canceló, que SHALL existir. El motivo de cancelación es opcional para la base.

#### Scenario: Estado por defecto

- **WHEN** se inserta un registro sin indicar estado
- **THEN** queda con estado `confirmed` y sin datos de cancelación

#### Scenario: Estado desconocido

- **WHEN** se inserta un registro con un estado distinto de `confirmed` y `cancelled`
- **THEN** la base rechaza la operación

#### Scenario: Cancelación completa

- **WHEN** se actualiza un registro a `cancelled` con fecha de cancelación y usuario que canceló
- **THEN** el registro queda cancelado

#### Scenario: Cancelación sin quién o cuándo

- **WHEN** se actualiza un registro a `cancelled` sin fecha de cancelación o sin usuario que canceló
- **THEN** la base rechaza la operación

#### Scenario: Datos de cancelación en un registro confirmado

- **WHEN** se registra una fecha o un usuario de cancelación en un registro `confirmed`
- **THEN** la base rechaza la operación

#### Scenario: Usuario que cancela inexistente

- **WHEN** se cancela un registro indicando un usuario que no existe
- **THEN** la base rechaza la operación
