# Design

## Context

- `/admin/metrics` existe con `RequireRole role="admin"` y muestra `PlaceholderPage`.
- `packages/shared` define `occupancyResponseSchema`, `companyMetricsResponseSchema`, `heatmapResponseSchema` y `segmentsResponseSchema`. Las rutas son `GET /api/v1/admin/metrics/{occupancy,companies,heatmap,segments}` y exigen `from` y `to`.
- La web ya tiene `apiRequest`, `getErrorMessage`, `useNarrowScreen`, `useFacilities`, `DatePickerInput` con el día actual resaltado (change 18) y los helpers de fecha de `booking/time.ts`.
- No hay librería de gráficos y no se agrega ninguna: cada gráfico tiene una sola serie, y alcanza con CSS.
- El prototipo aprobado usa los datos reales de la historia de demostración.

## Goals / Non-Goals

**Goals:**

- Mostrar todas las métricas de la API en una página legible en desktop y en un teléfono.
- Que una sección que falla no oculte a las demás.

**Non-Goals:**

- Cambios en la API, exportación y evolución en el tiempo.

## Decisions

### 1. Estructura

`apps/web/src/admin/metrics/`:

- `metrics-page.tsx` (período y composición).
- `metrics-period.ts` (cálculo del período y del período anterior, función pura con tests).
- `use-metrics.ts` (una query por endpoint).
- Una sección por archivo: `summary`, `occupancy`, `companies`, `heatmap` y `segments`.
- `metrics-page.module.css`.

### 2. Período en la URL

`period` (`7d`, `4w`, `3m` o `custom`) y, para `custom`, `from` y `to` van en los search params, como los filtros de Reservas.

- Los predefinidos terminan ayer: `to = hoy − 1` y `from = to − (días − 1)`, con 7, 28 y 90 días.
- El período anterior se calcula igual que la API: la misma cantidad de días, terminando el día previo a `from`. Sirve para el texto de comparación, y la respuesta de segmentos lo confirma en `previousPeriod`.
- "Personalizado" usa dos `DatePickerInput` con el día actual resaltado; Hasta limita su calendario a 365 días después de Desde.

### 3. Consultas

`useOccupancy(period, groupBy)`, `useCompanyMetrics(period)`, `useHeatmap(period, facilityId)` y `useSegments(period)` usan claves `['metrics', <endpoint>, ...]` con `placeholderData: keepPreviousData`. Los indicadores se calculan en la interfaz:

- **Ocupación general:** a partir de `occupancy` con `groupBy=facility`, como `Σ bookedHours / Σ availableHours`.
- **Reservas y cancelaciones:** a partir de `companies`, como `Σ bookings` y `Σ cancelledBookings`.

La query `groupBy=facility` se comparte con el selector "Instalaciones" de la sección de ocupación, así que no se consulta dos veces.

### 4. Gráficos con CSS

- **Barras:** `width` igual a `rate / maxRate` de la sección, con el porcentaje escrito al lado. El color es el azul de la marca.
- **Heatmap:** CSS grid. El color de cada celda es `color-mix(in oklab, var(--mantine-primary-color-filled) p%, var(--mantine-color-gray-1))`, con `p` proporcional a `rate / maxRate`, y un mínimo para que 0 % se distinga del fondo. La escala muestra 0 % y el máximo.
- Cada celda tiene `aria-label` con el día completo, la franja y el porcentaje, y `title` para el hover. En pantalla angosta la grilla se transpone: días en columnas, franjas en filas, con la hora solo en las franjas en punto.

### 5. Textos de segmentos

`SEGMENT_COPY` asocia cada `segment` con su nombre, su criterio (los umbrales de D7) y la acción sugerida en castellano. Así no se muestra el código de la API (`loyalty_discount`, etc.).

### 6. Errores

Cada sección decide su contenido: `Loader` mientras carga, y `Alert` con `getErrorMessage` y "Reintentar" (`refetch`) si falla. El período y las demás secciones siguen disponibles.

### 7. Tests

- Unitarios de `metrics-period` (los tres predefinidos, el personalizado y el período anterior).
- Componentes con MSW: `test/metrics-fixtures.ts` replica la respuesta de la historia de demostración, y hay un test por escenario.
- El E2E `metrics.spec.ts` usa la sesión del administrador y verifica los cuatro segmentos con sus empresas, porque la base de E2E carga la historia de demostración.

## Risks / Trade-offs

- [`color-mix` no existe en navegadores viejos] → Hoy está disponible en todos los navegadores actuales. El porcentaje está en el `title` y en el nombre accesible, así que la información no depende solo del color.
- [Escala relativa al máximo] → Con una ocupación baja se distinguen las diferencias. El porcentaje real siempre está escrito o en el nombre de la celda.
