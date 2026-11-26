# Spec Delta

## MODIFIED Requirements

### Requirement: Grilla de disponibilidad del día

La página de reserva del cliente (`/`) SHALL mostrar, para la fecha y la instalación elegidas, una grilla con una columna por sala y una fila por bloque de 30 minutos de 08:00 a 20:00, con los datos de `GET /api/v1/availability`. Cada bloque libre SHALL mostrarse por separado; los bloques no libres SHALL agruparse en tramos según la regla de tramos. Cada tramo SHALL mostrar su estado (ocupado, bloqueado, propio "Tu reserva" o pasado) y su horario de inicio y fin. Las horas SHALL mostrarse en la hora de Argentina.

#### Scenario: Estados de los bloques

- **WHEN** un cliente abre `/` y la disponibilidad tiene bloques `free`, `occupied`, `blocked`, `own` y `past`
- **THEN** la grilla muestra cada bloque con su estado y solo los bloques `free` se pueden elegir

#### Scenario: Hora de Argentina

- **WHEN** un bloque empieza a las `2026-11-26T12:00:00.000Z`
- **THEN** la grilla lo muestra en la fila de las 09:00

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

## ADDED Requirements

### Requirement: Tramos de la grilla

Cada reserva propia SHALL mostrarse como un único tramo con "Tu reserva" y su horario ("08:00 a 10:00"), según `GET /api/v1/bookings` de la fecha, de modo que dos reservas propias consecutivas se vean como tramos separados. Los bloques consecutivos ocupados o bloqueados de una sala SHALL agruparse en un tramo con su estado y su horario, sin distinguir reservas de otras empresas. Los bloques pasados consecutivos SHALL agruparse en un tramo sin texto.

#### Scenario: Dos reservas propias consecutivas

- **WHEN** el cliente tiene en Boardroom una reserva de 08:00 a 10:00 y otra de 10:00 a 12:00
- **THEN** la grilla muestra dos tramos "Tu reserva", uno con "08:00 a 10:00" y otro con "10:00 a 12:00"

#### Scenario: Ocupado por otras empresas

- **WHEN** Boardroom está ocupada de 09:00 a 10:30 por reservas de otras empresas
- **THEN** la grilla muestra un único tramo "Ocupado" con "09:00 a 10:30"

#### Scenario: Reservas propias no disponibles

- **WHEN** la consulta de las reservas propias falla y la disponibilidad tiene bloques `own` de 10:00 a 11:00
- **THEN** la grilla muestra un tramo "Tu reserva" con "10:00 a 11:00"
