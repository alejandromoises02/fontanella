# web-admin-bookings Specification

## Purpose

Permite al administrador ver las reservas y los bloqueos de todas las empresas, cancelarlos con un motivo y bloquear salas desde la interfaz.

## Requirements

### Requirement: Listado global de reservas

La página `/admin` SHALL mostrar las reservas y los bloqueos de `GET /api/v1/admin/bookings`, ordenados por inicio y paginados de a 20, con la paginación cuando hay más de una página. Sin filtros elegidos por el administrador, SHALL mostrar los registros desde la fecha actual (`from=<hoy>`). Sin resultados, SHALL mostrar "No hay reservas que coincidan con los filtros.".

#### Scenario: Apertura de la página

- **WHEN** el administrador abre `/admin` el jueves 26 de noviembre
- **THEN** la página consulta `GET /api/v1/admin/bookings` con `from=2026-11-26`, `page=1` y `pageSize=20`
- **AND** muestra los registros en el orden de la respuesta

#### Scenario: Otra página

- **WHEN** la respuesta informa `total` 64 y el administrador elige la página 2
- **THEN** la página consulta `page=2` y muestra esos registros

#### Scenario: Sin resultados

- **WHEN** la respuesta no tiene registros
- **THEN** la página muestra "No hay reservas que coincidan con los filtros."

### Requirement: Datos de cada registro del listado

Cada registro SHALL mostrar la fecha y el horario en hora de Argentina, la sala y la instalación, la empresa y el usuario que lo creó, y su estado: "Confirmada" si todavía no empezó, "Realizada" si ya empezó o terminó, o "Cancelada". Un bloqueo SHALL mostrar "Bloqueo" y su tipo ("Reunión interna", "Mantenimiento", "Reparación" u "Otro") en lugar de la empresa, y sus notas cuando existen. Un registro cancelado SHALL mostrar el motivo cuando existe y, si no, quién lo canceló.

#### Scenario: Bloqueo por mantenimiento

- **WHEN** el listado incluye un bloqueo `maintenance` de Focus, Downtown, con las notas "Cambio de proyector", creado por Laura Fontanella
- **THEN** el registro muestra "Focus", "Downtown", "Bloqueo · Mantenimiento", "Cambio de proyector" y "por Laura Fontanella"

#### Scenario: Reserva realizada

- **WHEN** son las 12:00 y el listado incluye una reserva confirmada de 08:00 a 09:00 de ese día y otra de 14:00 a 14:30
- **THEN** la primera se muestra "Realizada" y la segunda "Confirmada"

#### Scenario: Cancelada por el cliente

- **WHEN** el listado incluye una reserva de Driftwood Logistics cancelada por Diego Paz sin motivo
- **THEN** el registro muestra "Cancelada" y "Cancelada por Diego Paz"

#### Scenario: Cancelada por la administración

- **WHEN** el listado incluye una reserva cancelada por el administrador con el motivo "Mantenimiento de urgencia"
- **THEN** el registro muestra "Cancelada" y "Mantenimiento de urgencia"

### Requirement: Filtros del listado

La página SHALL ofrecer los filtros Desde, Hasta, Instalación, Sala, Empresa, Estado y Tipo, que SHALL enviarse como `from`, `to`, `facilityId`, `roomId`, `companyId`, `status` y `type`, y SHALL volver a la página 1 al cambiar. Sala SHALL estar deshabilitado hasta elegir una instalación y SHALL ofrecer solo sus salas; al cambiar la instalación, la sala elegida SHALL descartarse. "Limpiar filtros" SHALL volver a los filtros iniciales.

#### Scenario: Filtrar por empresa y estado

- **WHEN** el administrador elige la empresa "Atlas Consulting" y el estado "Cancelada"
- **THEN** la página consulta con el `companyId` de Atlas Consulting, `status=cancelled` y `page=1`

#### Scenario: Sala según la instalación

- **WHEN** el administrador todavía no eligió una instalación
- **THEN** el filtro Sala está deshabilitado
- **AND** al elegir "Riverside", Sala ofrece solo "Harbor" y "Lighthouse"

#### Scenario: Cambio de instalación

- **WHEN** el administrador eligió Riverside y la sala Harbor, y luego elige Downtown
- **THEN** la consulta deja de enviar el `roomId` de Harbor

#### Scenario: Limpiar filtros

- **WHEN** el administrador tiene filtros elegidos y elige "Limpiar filtros"
- **THEN** la página consulta solo con `from=<hoy>`, `page=1` y `pageSize=20`

### Requirement: Filtro de estado

El filtro Estado SHALL ofrecer "Confirmada", "Realizada" y "Cancelada". "Confirmada" SHALL consultar `status=confirmed` desde hoy o desde la fecha Desde si es posterior; "Realizada", `status=confirmed` hasta hoy o hasta la fecha Hasta si es anterior; "Cancelada", `status=cancelled`. Al elegir "Realizada" sin una fecha Desde elegida, el listado SHALL incluir todo el historial. La API filtra por día, así que el día actual puede aparecer en ambas opciones con el estado exacto de cada registro.

#### Scenario: Reservas realizadas

- **WHEN** el jueves 26 de noviembre el administrador abre `/admin` y elige el estado "Realizada"
- **THEN** la página consulta con `status=confirmed`, `to=2026-11-26`, sin `from`, `page=1` y `pageSize=20`

#### Scenario: Reservas confirmadas desde una fecha pasada

- **WHEN** el administrador eligió Desde el 1 de noviembre y elige el estado "Confirmada" el 26 de noviembre
- **THEN** la página consulta con `status=confirmed` y `from=2026-11-26`

### Requirement: Día actual en los calendarios de los filtros

Los calendarios de los filtros Desde y Hasta SHALL resaltar el día actual en hora de Argentina, para encontrarlo rápido.

#### Scenario: Hoy resaltado

- **WHEN** el administrador abre el calendario de "Desde" el jueves 26 de noviembre
- **THEN** el día 26 de noviembre se ve resaltado como el día actual

### Requirement: Cancelación con motivo

Solo los registros confirmados que todavía no empezaron SHALL ofrecer "Cancelar", que SHALL abrir un formulario con la empresa o el tipo de bloqueo, la sala, la instalación, la fecha, el horario y el campo "Motivo". Al confirmar, SHALL enviar `POST /api/v1/admin/bookings/:id/cancel` con el motivo, mostrar "Reserva cancelada" y volver a consultar el listado. Un rechazo SHALL mostrar el mensaje traducido de su código y volver a consultar el listado.

#### Scenario: Cancelar con motivo

- **WHEN** el administrador elige "Cancelar" en la reserva de Atlas Consulting, escribe "Mantenimiento de urgencia" y confirma
- **THEN** la interfaz envía la cancelación con `reason` "Mantenimiento de urgencia", muestra "Reserva cancelada" y el registro se ve "Cancelada" con ese motivo

#### Scenario: Registro cancelado

- **WHEN** el listado incluye una reserva cancelada
- **THEN** ese registro no ofrece "Cancelar"

#### Scenario: Reserva que ya empezó

- **WHEN** son las 12:00 y el listado incluye una reserva confirmada de 11:30 a 12:30 y otra de 08:00 a 09:00 del mismo día
- **THEN** ninguna de las dos ofrece "Cancelar"

#### Scenario: Ya cancelada

- **WHEN** la API responde `409` con código `BOOKING_ALREADY_CANCELLED`
- **THEN** la interfaz muestra el mensaje traducido de ese código y vuelve a consultar el listado

### Requirement: Motivo obligatorio en la interfaz

El motivo SHALL ser obligatorio y de hasta 500 caracteres. Confirmar con el motivo vacío o solo con espacios SHALL mostrar "Indique el motivo de la cancelación." sin enviar ninguna solicitud.

#### Scenario: Motivo vacío

- **WHEN** el administrador confirma la cancelación con el motivo "   "
- **THEN** el formulario muestra "Indique el motivo de la cancelación." y no se envía ninguna solicitud

#### Scenario: Límite de caracteres

- **WHEN** el administrador escribe un motivo
- **THEN** el campo no admite más de 500 caracteres y muestra cuántos lleva

### Requirement: Bloqueo de salas

El botón "Bloquear sala" SHALL abrir un formulario con Sala (agrupada por instalación), Fecha (días hábiles entre hoy y 90 días), Inicio, Fin, Tipo y Notas opcionales de hasta 500 caracteres. Al confirmar, SHALL enviar `POST /api/v1/admin/blocks`, mostrar "Sala bloqueada" y volver a consultar el listado. Un rechazo de la API SHALL mostrar el mensaje traducido de su código y mantener el formulario abierto.

#### Scenario: Bloquear por mantenimiento

- **WHEN** el administrador elige Focus, Downtown, el viernes 27 de noviembre de 09:00 a 12:00, tipo "Mantenimiento" y notas "Cambio de proyector", y confirma
- **THEN** la interfaz envía el bloqueo con `blockType` `maintenance` y `notes` "Cambio de proyector", y muestra "Sala bloqueada"

#### Scenario: Sala ocupada

- **WHEN** la API responde `409` con código `ROOM_NOT_AVAILABLE`
- **THEN** la interfaz muestra el mensaje traducido de ese código y el formulario sigue abierto con los datos elegidos

### Requirement: Horarios disponibles para bloquear

Inicio SHALL estar deshabilitado hasta elegir una sala y SHALL ofrecer solo los bloques libres de esa sala en la fecha elegida, según `GET /api/v1/availability`: los bloques pasados, reservados, bloqueados o dentro del tiempo de preparación de la sala SHALL NOT ofrecerse. Fin SHALL ofrecer solo los fines de bloques libres consecutivos desde el inicio. Para bloquear un horario ocupado, primero hay que cancelar la reserva o el bloqueo que lo ocupa.

#### Scenario: Horarios pasados del día actual

- **WHEN** son las 12:00 del jueves 26 de noviembre y el administrador elige Focus para ese día
- **THEN** Inicio ofrece desde las 12:00 y no ofrece los bloques anteriores

#### Scenario: Horario ya bloqueado

- **WHEN** Focus tiene un bloqueo de 18:30 a 20:00 y el administrador elige Focus para ese día
- **THEN** Inicio no ofrece 18:30, 19:00 ni 19:30
- **AND** con el inicio 17:00, Fin ofrece solo "17:30", "18:00" y "18:30"

#### Scenario: Fines posibles

- **WHEN** Focus está libre y el administrador elige el inicio 19:00
- **THEN** Fin ofrece solo "19:30" y "20:00"

### Requirement: Cancelación de bloqueos

Cancelar un bloqueo SHALL usar el mismo formulario con el título y el botón "Cancelar bloqueo" y el aviso "La sala vuelve a quedar disponible en ese horario.", sin el aviso dirigido a la empresa, y al confirmar SHALL mostrar "Bloqueo cancelado".

#### Scenario: Cancelar un bloqueo

- **WHEN** el administrador elige "Cancelar" en un bloqueo, escribe "Ya no se requiere" y confirma
- **THEN** el formulario se titula "Cancelar bloqueo", no menciona a la empresa, y la interfaz muestra "Bloqueo cancelado"

### Requirement: Legibilidad del listado

El estado de cada registro SHALL leerse completo y la fecha y el horario SHALL NOT partirse en varias líneas. Las notas de más de 120 caracteres SHALL mostrarse resumidas en dos líneas con "Ver más", que SHALL mostrarlas completas, y "Ver menos" SHALL volver a resumirlas.

#### Scenario: Notas largas

- **WHEN** un bloqueo tiene notas de 300 caracteres
- **THEN** el registro muestra "Ver más" y, al elegirlo, muestra "Ver menos"

### Requirement: Listado en pantalla angosta

En una ventana de menos de 768 px de ancho, el listado SHALL mostrar cada registro con sus datos apilados en lugar de una tabla, los filtros SHALL abrirse en un panel con el botón "Filtros", que SHALL indicar cuántos filtros distintos de los iniciales hay elegidos, y la página SHALL NOT desbordarse horizontalmente.

#### Scenario: Registros apilados en un teléfono

- **WHEN** el administrador abre `/admin` con una ventana de 390 px y elige la empresa "Atlas Consulting"
- **THEN** cada registro se muestra apilado, el botón dice "Filtros (1)" y el ancho del documento no supera el de la ventana
