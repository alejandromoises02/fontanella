# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Período e indicadores

Commit propuesto: `feat(web): show the metrics period and summary`

- [x] 1.1 Escribir los unitarios de `metrics-period` y los tests de "Período del dashboard" e "Indicadores del período", y registrar el RED
- [x] 1.2 Implementar la página, el período en la URL, `useOccupancy`, `useCompanyMetrics` y los indicadores (design, decisiones 1 a 3); verificar GREEN
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Ocupación y uso por empresa

Commit propuesto: `feat(web): show occupancy and company usage metrics`

- [x] 2.1 Escribir los tests de "Ocupación por sala o instalación" y "Uso por empresa en el dashboard", y registrar el RED
- [x] 2.2 Implementar las barras y la tabla (design, decisión 4); verificar GREEN
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Heatmap

Commit propuesto: `feat(web): show the occupancy heatmap`

- [x] 3.1 Escribir los tests de "Heatmap en el dashboard" y "Errores de las métricas", y registrar el RED
- [x] 3.2 Implementar el heatmap, el selector de instalación y los errores por sección (design, decisiones 4 y 6); verificar GREEN
- [x] 3.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 4. Segmentos y pantalla angosta

Commit propuesto: `feat(web): show customer segments with suggested actions`

- [x] 4.1 Escribir los tests de "Segmentos en el dashboard", "Sugerencia cruzada en el dashboard" y "Dashboard en pantalla angosta", y registrar el RED
- [x] 4.2 Implementar las tarjetas de segmentos, la sugerencia cruzada y el heatmap transpuesto (design, decisiones 4 y 5); verificar GREEN
- [x] 4.3 Escribir el E2E `metrics.spec.ts` (segmentos con la historia de demostración y sin desborde en 390 px); verificar `pnpm e2e` en verde
- [x] 4.4 Verificar con Playwright contra la base local, en 1280 px y en 390 px, con capturas
- [x] 4.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
| ----- | ---- | ---------------- |
| 1.1 | `test/metrics/metrics-period.test.ts` (3) y `metrics-page.test.tsx` (4) | No existía `metrics-period` (`Failed to resolve import`) y `/admin/metrics` mostraba el marcador de posición: no había selector de período, consultas a las métricas ni región "Resumen del período" |
| 2.1 | `test/metrics/metrics-sections.test.tsx` (4) | No existían las regiones "Ocupación por sala" ni la tabla "Uso por empresa" |
| 3.1 | `test/metrics/metrics-sections.test.tsx` "Heatmap in the dashboard" (2) y "Metrics errors" (1), más la consulta del heatmap en el período por defecto | No había región "Ocupación por día y horario" ni consulta al heatmap. El escenario "Celda con nombre" se corrigió de 0,25 a 0,2, que es el valor real del lunes a las 15:00 en la historia de demostración |
| 4.1 | `test/metrics/metrics-segments.test.tsx` (3) y la consulta de segmentos en el período por defecto | No había región "Segmentos de clientes" ni consulta de segmentos. **Pasó desde el inicio:** "shows the days as columns of the heatmap", porque la grilla transpuesta se implementó con el heatmap en el grupo 3; queda como test del comportamiento |

## Notas de implementación

- Los indicadores, las barras y el heatmap se dibujan con CSS (`color-mix` para el tono del heatmap), sin dependencias nuevas.
- Verificación visual contra la base local en 1280 px y 390 px: coincide con el prototipo aprobado, sin desborde horizontal (`scrollWidth - clientWidth = 0`). En 390 px el selector "Salas / Instalaciones" no entraba junto al título; el encabezado de cada sección pasa a dos líneas cuando no hay lugar.
- El E2E `metrics.spec.ts` usa la sesión del administrador del proyecto `setup`.

## Workflow follow-up

- Actualizar D18: el change 19 queda hecho.
- Archivar el change después de su revisión.
