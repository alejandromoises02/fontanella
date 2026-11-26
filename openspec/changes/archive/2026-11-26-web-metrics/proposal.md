# Proposal

## Why

La API ya calcula las métricas del enunciado: ocupación por sala e instalación, heatmap por día y franja, uso por empresa, segmentos de clientes y sugerencia cruzada (change 14). Pero la sección "Métricas" del administrador todavía es un marcador de posición, así que esa información solo se puede consultar desde Swagger. El prototipo del dashboard ya está aprobado.

## What Changes

- **Período:** la página `/admin/metrics` ofrece "7 días", "4 semanas" (por defecto), "3 meses" y "Personalizado". Los períodos predefinidos terminan el día anterior, para comparar días completos. Debajo se muestran las fechas exactas y el período anterior con el que se comparan los segmentos.
- **Indicadores:** ocupación general, horas reservadas, cantidad de reservas y porcentaje de cancelaciones, cada uno con su detalle.
- **Ocupación por sala o por instalación:** barras horizontales con el porcentaje escrito, y un selector "Salas" o "Instalaciones".
- **Uso por empresa:** tabla ordenada por horas, con reservas, canceladas y tasa de cancelación. Una tasa de 25 % o más se resalta, con el mismo umbral que el segmento de alta cancelación.
- **Heatmap por día y horario:** grilla de los días hábiles por franjas de 30 minutos, en un único tono que se oscurece con la ocupación, con escala y con un selector de instalación. En pantalla angosta, la grilla se transpone para no desplazarse horizontalmente.
- **Segmentos de clientes:** una tarjeta por segmento (Top, En caída, Bajo uso, Alta cancelación) con su criterio, sus empresas y la acción sugerida en castellano. La tarjeta "Bajo uso" incluye la sugerencia cruzada: las franjas con menos ocupación.
- **E2E:** el administrador abre "Métricas" con la historia de demostración y ve los cuatro segmentos con sus empresas.

## Capabilities

### New Capabilities

- `web-metrics`: el dashboard de métricas del administrador en la interfaz.

### Modified Capabilities

Ninguna.

## Impact

- **Código:** `apps/web/src/admin/metrics` (página, secciones y hooks), `apps/web/src/app/routes.tsx` (reemplaza el marcador de posición de "Métricas") y un E2E nuevo. Sin cambios en la API ni en `packages/shared`, y sin dependencias nuevas: los gráficos se dibujan con CSS.
- **Fuera de alcance:** exportar las métricas, gráficos de evolución en el tiempo y notificar a las empresas sobre las acciones sugeridas.
