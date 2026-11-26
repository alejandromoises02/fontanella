# web-metrics Specification

## Purpose

Permite al administrador ver en la interfaz la ocupación de las salas, el uso de las empresas y los segmentos de clientes con su acción sugerida, para decidir promociones con datos.

## Requirements

### Requirement: Período del dashboard

La página `/admin/metrics` SHALL ofrecer los períodos "7 días", "4 semanas" y "3 meses", que terminan el día anterior al actual, y "Personalizado", con fechas Desde y Hasta de hasta 366 días. Al abrirla SHALL usar "4 semanas". SHALL mostrar las fechas del período y las del período anterior, y SHALL consultar todas las métricas con ese `from` y ese `to`.

#### Scenario: Período por defecto

- **WHEN** el administrador abre `/admin/metrics` el jueves 26 de noviembre de 2026
- **THEN** la página consulta las métricas con `from=2026-10-29` y `to=2026-11-25`
- **AND** muestra "29 de octubre al 25 de noviembre, comparado con el 1 al 28 de octubre"

#### Scenario: Otro período

- **WHEN** el administrador elige "7 días"
- **THEN** la página consulta las métricas con `from=2026-11-19` y `to=2026-11-25`

#### Scenario: Período personalizado

- **WHEN** el administrador elige "Personalizado" con Desde el 1 de noviembre y Hasta el 15 de noviembre
- **THEN** la página consulta las métricas con `from=2026-11-01` y `to=2026-11-15`

### Requirement: Indicadores del período

La página SHALL mostrar la ocupación general (horas reservadas sobre horas disponibles de todas las instalaciones), las horas reservadas, la cantidad de reservas de las empresas y el porcentaje de cancelaciones sobre esas reservas.

#### Scenario: Indicadores con la historia de demostración

- **WHEN** las instalaciones suman 78 horas reservadas de 1.200 disponibles y las empresas, 44 reservas con 8 canceladas
- **THEN** la página muestra "7 %", "78 h", "44" y "18 %"

### Requirement: Ocupación por sala o instalación

La página SHALL mostrar la ocupación de cada sala con su instalación, como una barra y su porcentaje, y el selector "Instalaciones" SHALL mostrar la ocupación por instalación. Las barras SHALL compartir una escala que llega a la mayor ocupación del período.

#### Scenario: Por sala

- **WHEN** Lighthouse, de Riverside, tiene una ocupación de 0,11
- **THEN** la página muestra "Lighthouse", "Riverside" y "11 %"

#### Scenario: Por instalación

- **WHEN** el administrador elige "Instalaciones"
- **THEN** la página consulta la ocupación con `groupBy=facility` y muestra "Downtown" y "Riverside" con su porcentaje

### Requirement: Uso por empresa en el dashboard

La página SHALL mostrar una tabla con cada empresa con actividad en el período, en el orden de la respuesta, con sus horas reservadas, reservas, canceladas y tasa de cancelación. Una tasa de 25 % o más SHALL resaltarse, y una empresa dada de baja SHALL indicarlo.

#### Scenario: Alta cancelación

- **WHEN** Driftwood Logistics tiene 16 reservas con 8 canceladas
- **THEN** la fila muestra "16", "8" y "50 %" resaltado

#### Scenario: Empresa dada de baja

- **WHEN** una empresa de la tabla tiene `active` `false`
- **THEN** la fila indica "Dada de baja"

### Requirement: Heatmap en el dashboard

La página SHALL mostrar la ocupación por día hábil y franja de 30 minutos, de 08:00 a 20:00, con un único tono que se oscurece con la ocupación y una escala que llega a la mayor ocupación del período. Cada celda SHALL tener un nombre accesible con el día, la franja y el porcentaje. Un selector de instalación SHALL consultar el heatmap con `facilityId`; por defecto SHALL mostrar todas.

#### Scenario: Celda con nombre

- **WHEN** el lunes a las 15:00 la ocupación es 0,2
- **THEN** la celda se nombra "Lunes 15:00, 20 %"

#### Scenario: Una instalación

- **WHEN** el administrador elige la instalación "Riverside" en el heatmap
- **THEN** la página consulta el heatmap con el `facilityId` de Riverside

### Requirement: Segmentos en el dashboard

La página SHALL mostrar una tarjeta por segmento con su nombre, su criterio, sus empresas y la acción sugerida: "Top" con "Descuento por fidelidad", "En caída" con "Promoción de retención" y las horas del período anterior, "Bajo uso" con "Incentivo de reactivación" y "Alta cancelación" con "Revisar política de cancelación" y la tasa de cada empresa. Un segmento sin empresas SHALL indicarlo.

#### Scenario: Segmentos con la historia de demostración

- **WHEN** la respuesta tiene Atlas en `top`, Brightline y Cedar en `declining`, Cedar en `low_usage` y Driftwood en `high_cancellation`
- **THEN** cada tarjeta muestra esas empresas y su acción sugerida
- **AND** Brightline muestra "17 h (antes 40 h)"

#### Scenario: Segmento vacío

- **WHEN** ninguna empresa está en `top`
- **THEN** la tarjeta "Top" muestra "Ninguna empresa en este segmento."

### Requirement: Sugerencia cruzada en el dashboard

La tarjeta "Bajo uso" SHALL mostrar las franjas de `lowOccupancySlots` para ofrecerlas a esas empresas.

#### Scenario: Franjas para reactivar

- **WHEN** `lowOccupancySlots` tiene el lunes a las 08:00, a las 08:30 y a las 13:30
- **THEN** la tarjeta muestra "Ofrecer las franjas con menos ocupación: Lun 08:00, Lun 08:30, Lun 13:30"

### Requirement: Dashboard en pantalla angosta

En una ventana de menos de 768 px de ancho, las secciones SHALL apilarse, el heatmap SHALL mostrar los días en columnas y las franjas en filas, y la página SHALL NOT desbordarse horizontalmente.

#### Scenario: Dashboard en un teléfono

- **WHEN** el administrador abre `/admin/metrics` con una ventana de 390 px
- **THEN** el heatmap muestra "Lun" a "Vie" como columnas y el ancho del documento no supera el de la ventana

### Requirement: Errores de las métricas

Cada sección SHALL mostrar su propia carga y, si su consulta falla, el mensaje traducido y "Reintentar", sin ocultar las demás secciones.

#### Scenario: Falla una sección

- **WHEN** la consulta del heatmap responde `500` y las demás responden bien
- **THEN** el heatmap muestra el mensaje de error y "Reintentar", y las demás secciones muestran sus datos
