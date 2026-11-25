# admin-metrics Specification

## Purpose

Da al administrador métricas de negocio sobre el uso de salas e instalaciones, el comportamiento de cada empresa, las franjas de baja ocupación y los segmentos de clientes con acciones comerciales sugeridas.

## Requirements

### Requirement: Período de las métricas

Todas las rutas de `/api/v1/admin/metrics` SHALL exigir `from` y `to` como fechas locales `YYYY-MM-DD`, inclusive, con `from` no posterior a `to` y un rango de hasta 366 días; si no, SHALL responder `400` con código `VALIDATION_ERROR`. Una reserva SHALL contar en el período según su inicio. SHALL ser exclusivas del administrador.

#### Scenario: Parámetros inválidos

- **WHEN** se pide una métrica sin `from`, con `from` posterior a `to` o con un rango de 367 días
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`

#### Scenario: Solo administradores

- **WHEN** un cliente llama a cualquier ruta de `/api/v1/admin/metrics`
- **THEN** la respuesta es `403`

### Requirement: Ocupación por sala o instalación

`GET /api/v1/admin/metrics/occupancy` con `groupBy` `room` (por defecto) o `facility` SHALL devolver, por cada sala o instalación, `availableHours`, `bookedHours`, `blockedHours` y `occupancyRate`. Las horas disponibles SHALL ser el horario de atención de los días hábiles del período menos las horas bloqueadas; las reservadas, las de reservas confirmadas.

#### Scenario: Bloqueos descontados

- **WHEN** una sala tiene, en una semana hábil, 12 horas reservadas y un bloqueo de 4 horas
- **THEN** informa `availableHours` 56, `bookedHours` 12, `blockedHours` 4 y `occupancyRate` 0,2143

#### Scenario: Canceladas excluidas

- **WHEN** una reserva de la sala está cancelada
- **THEN** sus horas no cuentan en `bookedHours`

#### Scenario: Por instalación

- **WHEN** se pide con `groupBy=facility`
- **THEN** cada instalación suma las horas de todas sus salas y su `occupancyRate` es reservadas sobre disponibles

#### Scenario: Sin tiempo disponible

- **WHEN** el período no tiene días hábiles
- **THEN** cada sala informa `availableHours` 0 y `occupancyRate` 0

### Requirement: Uso por empresa

`GET /api/v1/admin/metrics/companies` SHALL devolver, por cada empresa con reservas en el período, `bookedHours` de reservas confirmadas, `bookings` (confirmadas y canceladas), `cancelledBookings`, `cancellationRate` y `active`, ordenadas por horas de mayor a menor. Una empresa dada de baja SHALL aparecer con `active` `false`.

#### Scenario: Empresa con cancelaciones

- **WHEN** una empresa tiene tres reservas confirmadas de una hora y una cancelada
- **THEN** informa `bookedHours` 3, `bookings` 4, `cancelledBookings` 1 y `cancellationRate` 0,25

#### Scenario: Empresa dada de baja

- **WHEN** una empresa con reservas en el período fue dada de baja
- **THEN** aparece con `active` `false`

### Requirement: Heatmap de ocupación

`GET /api/v1/admin/metrics/heatmap` con `facilityId` opcional SHALL devolver 120 celdas, una por día hábil (1 a 5) y franja de 30 minutos entre las 08:00 y las 20:00, cada una con `weekday`, `startTime` (`HH:MM`) y `occupancyRate`: minutos reservados sobre minutos disponibles de las salas en esa celda durante el período, descontando los bloqueados.

#### Scenario: Celda ocupada

- **WHEN** el período tiene dos martes, la instalación tiene dos salas y una de ellas tiene una reserva un martes de 10:00 a 11:00
- **THEN** las celdas del martes a las `10:00` y `10:30` informan `occupancyRate` 0,25

#### Scenario: Instalación inexistente

- **WHEN** se pide con un `facilityId` que no existe
- **THEN** la respuesta es `404` con código `FACILITY_NOT_FOUND`

### Requirement: Segmentos de clientes

`GET /api/v1/admin/metrics/segments` SHALL clasificar las empresas activas en `top`, `declining`, `low_usage` y `high_cancellation`, cada una con su `suggestedAction`. Una empresa SHALL poder estar en más de un segmento. El período anterior SHALL ser el de igual cantidad de días inmediatamente previo a `from`.

#### Scenario: Empresa top

- **WHEN** una empresa está en el 25 % de empresas activas con más horas del período (al menos una) y tiene horas
- **THEN** está en `top` con `suggestedAction` `loyalty_discount`

#### Scenario: Empresa en caída

- **WHEN** una empresa tuvo horas en el período anterior y en el actual tiene como máximo el 70 % de ellas
- **THEN** está en `declining` con `suggestedAction` `retention_offer`

#### Scenario: Empresa de bajo uso

- **WHEN** una empresa tiene menos del 25 % del promedio de horas de las empresas activas, incluso cero
- **THEN** está en `low_usage` con `suggestedAction` `reactivation_incentive`

#### Scenario: Empresa con alta cancelación

- **WHEN** una empresa tiene al menos 4 reservas en el período y canceló al menos el 25 %
- **THEN** está en `high_cancellation` con `suggestedAction` `cancellation_policy_review`

### Requirement: Sugerencia cruzada

La respuesta de segmentos SHALL incluir `lowOccupancySlots`: las 3 celdas del heatmap de todas las instalaciones con menor ocupación en el período, ordenadas por ocupación y luego por día y franja, para ofrecerlas a las empresas de `low_usage`.

#### Scenario: Franjas para reactivar

- **WHEN** el período tiene franjas sin reservas
- **THEN** `lowOccupancySlots` lista 3 de ellas con `occupancyRate` 0, empezando por el lunes a las `08:00`

#### Scenario: Historia de demostración

- **WHEN** se cargó la historia de demostración y se piden los segmentos de los últimos 28 días
- **THEN** Atlas está en `top`, Brightline en `declining`, Cedar en `low_usage` y Driftwood en `high_cancellation`
