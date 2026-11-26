# web-booking Specification

## Purpose

Permite al cliente ver de un vistazo qué salas están libres en un día y una instalación, y reservar un horario libre entendiendo el resultado de la operación.

## Requirements

### Requirement: Grilla de disponibilidad del día

La página de reserva del cliente (`/`) SHALL mostrar, para la fecha y la instalación elegidas, una grilla con una columna por sala y una fila por bloque de 30 minutos de 08:00 a 20:00, con los datos de `GET /api/v1/availability`. Cada bloque libre SHALL mostrarse por separado y los no libres SHALL agruparse en tramos con su estado y su horario (ver "Tramos de la grilla"). Las horas SHALL mostrarse en la hora de Argentina.

#### Scenario: Estados de los bloques

- **WHEN** un cliente abre `/` y la disponibilidad tiene bloques `free`, `occupied`, `blocked`, `own` y `past`
- **THEN** la grilla muestra cada bloque con su estado y solo los bloques `free` se pueden elegir

#### Scenario: Hora de Argentina

- **WHEN** un bloque empieza a las `2026-11-26T12:00:00.000Z`
- **THEN** la grilla lo muestra en la fila de las 09:00

### Requirement: Datos de cada sala

Cada columna SHALL mostrar el nombre de la sala, su capacidad en personas y una imagen de la sala. Una sala sin imagen propia SHALL mostrar una imagen genérica.

#### Scenario: Sala del seed

- **WHEN** la grilla muestra la sala "Boardroom" de 16 personas
- **THEN** la columna muestra "Boardroom", "16 personas" y la imagen de esa sala

#### Scenario: Sala nueva

- **WHEN** la grilla muestra una sala que no tiene imagen propia
- **THEN** la columna muestra la imagen genérica

### Requirement: Selección de fecha e instalación

La página SHALL abrirse en el día hábil actual o el siguiente, y en la primera instalación de `GET /api/v1/facilities`. El cliente SHALL poder elegir otra instalación y otra fecha; solo SHALL poder elegir días hábiles entre hoy y 90 días hacia adelante.

#### Scenario: Cambio de instalación

- **WHEN** el cliente elige la instalación "Riverside"
- **THEN** la grilla muestra las salas de "Riverside"

#### Scenario: Fin de semana

- **WHEN** el cliente abre el selector de fecha
- **THEN** los sábados, los domingos, los días pasados y los posteriores al día 90 no se pueden elegir

### Requirement: Indicador del momento actual

Cuando la fecha elegida es hoy, la grilla SHALL marcar la hora actual con una línea rotulada "Ahora" y la hora. En otras fechas SHALL NOT mostrarla.

#### Scenario: Día actual

- **WHEN** el cliente ve la grilla de hoy a las 09:10
- **THEN** la grilla muestra la línea "Ahora 09:10"

#### Scenario: Otro día

- **WHEN** el cliente ve la grilla de mañana
- **THEN** la grilla no muestra la línea "Ahora"

### Requirement: Formulario de reserva

Al elegir un bloque libre, la interfaz SHALL abrir un formulario con la instalación, la sala, la fecha y el inicio precargados. El fin SHALL elegirse entre los horarios posibles: desde 30 minutos después del inicio, sin incluir bloques que no estén libres, hasta el cierre del día y, si hay una duración máxima configurada (`GET /api/v1/booking-rules`), sin superarla. El fin inicial SHALL ser 30 minutos después del inicio, o el final del rango si el formulario se abre desde un arrastre.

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

### Requirement: Confirmación de la reserva

Al confirmar, la interfaz SHALL enviar `POST /api/v1/bookings` con `roomId`, `startsAt` y `endsAt`. Si la respuesta es `201`, SHALL cerrar el formulario, mostrar "Reserva confirmada" con la sala y el horario, y actualizar la grilla, donde los bloques reservados pasan a "Tu reserva".

#### Scenario: Reserva exitosa

- **WHEN** el cliente confirma Boardroom de 10:00 a 11:00 y la API responde `201`
- **THEN** se envía `POST /api/v1/bookings` con los inicios y fines en ISO 8601
- **AND** la interfaz muestra "Reserva confirmada" con "Boardroom, de 10:00 a 11:00"
- **AND** la grilla vuelve a consultarse y muestra esos bloques como "Tu reserva"

### Requirement: Reserva rechazada

Si la API rechaza la reserva, la interfaz SHALL mostrar el mensaje traducido del código, SHALL cerrar el formulario y SHALL actualizar la grilla para reflejar el estado actual.

#### Scenario: Otro cliente reservó antes

- **WHEN** el cliente confirma una reserva y la API responde `409` con código `ROOM_NOT_AVAILABLE`
- **THEN** la interfaz muestra "La sala ya está reservada en ese horario."
- **AND** la grilla vuelve a consultarse

### Requirement: Disponibilidad actualizada

La grilla SHALL volver a consultarse cuando el cliente regresa a la pestaña de la aplicación, de modo que las reservas canceladas por otros vuelvan a verse libres.

#### Scenario: Cancelación hecha por otro

- **WHEN** un bloque estaba ocupado, la reserva se cancela y el cliente vuelve a la pestaña
- **THEN** la grilla muestra ese bloque libre

### Requirement: Errores al consultar la disponibilidad

Si la disponibilidad no se puede obtener, la página SHALL mostrar el mensaje traducido del error con la opción de reintentar, en lugar de la grilla.

#### Scenario: API caída

- **WHEN** `GET /api/v1/availability` falla por un error de red
- **THEN** la página muestra el mensaje de error de conexión y un botón "Reintentar"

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

### Requirement: Selección arrastrando

Al presionar con el mouse sobre un bloque libre y arrastrar sobre bloques libres de la misma sala, la grilla SHALL marcar los bloques del rango mientras se arrastra y, al soltar, SHALL abrir el formulario con el inicio en el primer bloque y el fin al final del último. El rango SHALL NOT incluir bloques que no estén libres, bloques de otra sala ni superar la duración máxima configurada. Un clic sin arrastrar SHALL abrir el formulario con 30 minutos.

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

### Requirement: Detalle de una reserva propia desde la grilla

Cada tramo "Tu reserva" de la grilla SHALL poder elegirse con el mouse o el teclado y SHALL abrir el detalle de esa reserva (sala, instalación, fecha y horario). Si la reserva todavía no empezó, el detalle SHALL ofrecer "Cancelar reserva", con la misma confirmación y el mismo resultado que en "Mis reservas"; al cancelar, el tramo SHALL verse libre.

#### Scenario: Cancelar desde la grilla

- **WHEN** el cliente elige el tramo "Tu reserva" de Boardroom de 10:00 a 11:00, elige "Cancelar reserva" y confirma
- **THEN** la interfaz muestra "Reserva cancelada"
- **AND** la grilla vuelve a consultarse y los bloques de 10:00 y 10:30 de Boardroom se pueden elegir

#### Scenario: Tramo propio sin reserva conocida

- **WHEN** la consulta de las reservas propias falló y la grilla agrupó bloques `own` sin una reserva asociada
- **THEN** el tramo "Tu reserva" se muestra, pero no se puede elegir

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
