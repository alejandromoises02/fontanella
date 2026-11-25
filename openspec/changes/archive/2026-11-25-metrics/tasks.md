# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Cálculos de período y segmentos

Commit propuesto: `feat(api): add metrics period and segment calculations`

- [x] 1.1 Escribir los tests unitarios de `metrics-period.ts` (instantes del período local, días hábiles y cantidad por día de la semana, período anterior de igual largo, cambio de mes) y de `segments.ts` (cada segmento con su umbral exacto y su borde, empresa en varios segmentos, `top` con empresas sin horas, sugerencia cruzada con las 3 celdas de menor ocupación y su desempate), y registrar el RED
- [x] 1.2 Implementar `metrics-period.ts` y `segments.ts` (design, decisiones 2 y 5); verificar que los tests 1.1 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Consultas de métricas

Commit propuesto: `feat(api): add metrics queries`

- [x] 2.1 Escribir los tests de integración de `metrics.queries.ts`: ocupación por sala y por instalación (bloqueos descontados, canceladas excluidas, salas sin reservas, reservas fuera del período), uso por empresa (cancelaciones, empresa dada de baja, orden), heatmap (celda ocupada, bloqueo descontado, filtro por instalación) y horas por empresa de los períodos actual y anterior; registrar el RED
- [x] 2.2 Implementar `metrics.queries.ts` (design, decisiones 3 y 4); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoints de métricas

Commit propuesto: `feat(api): add admin metrics endpoints`

- [x] 3.1 Escribir los tests HTTP de `admin-metrics` (parámetros inválidos, cliente `403` en las cuatro rutas, los escenarios de ocupación, uso por empresa, heatmap con instalación inexistente, segmentos y sugerencia cruzada, y los segmentos sobre la historia de demostración con un `now` fijo) y la expectativa de las cuatro rutas como `admin` en el test de niveles, y registrar el RED
- [x] 3.2 Implementar los schemas de métricas en `packages/shared` y `metrics.routes.ts` con su registro en `app.ts`, con el redondeo de la decisión 6; verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local con la historia de demostración: las cuatro métricas de los últimos 28 días responden `200`, la ocupación de una sala con bloqueo descuenta sus horas, el heatmap muestra vacías las franjas de 08:00 y del viernes a la tarde, y los segmentos reconocen a las cuatro empresas
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/metrics/metrics-period.test.ts`, `test/metrics/segments.test.ts` (12 tests) | `Cannot find module` para `metrics-period.js` y `segments.js`. **Test corregido antes de implementar:** los valores del borde de bajo uso no estaban en el borde real (promedio 27,4 en lugar de 40) |
| 2.1 | `test/metrics/metrics-queries.test.ts` (8 tests) | `Cannot find module` para `metrics.queries.js`: no existían las consultas |
| 3.1 | `test/http/admin-metrics.test.ts` (24 tests), `test/http/access-control.test.ts` | `404`: no existían las rutas `/admin/metrics`; el test de niveles no encontraba las cuatro rutas |

## Notas de implementación

- Los umbrales de los segmentos viven en `SEGMENT_THRESHOLDS` (`segments.ts`). Dentro de cada segmento las empresas se ordenan por horas de mayor a menor y luego por nombre.
- `findOccupancy` y `findHeatmap` devuelven las cifras ya calculadas (disponibles, tasas, 120 celdas): las consultas SQL agregan horas y franjas, y el cálculo con el calendario del período se hace en el mismo módulo para que las rutas solo serialicen.
- `withDateRangeChecks` de `packages/shared` pasó a exportarse para reutilizar en las métricas las mismas validaciones de rango que los listados.

## Verificación manual (tarea 3.3)

Con `pnpm dev:api` y la base local con la historia de demostración, período del 28/10 al 24/11: las cuatro métricas respondieron `200`. En la semana del 12 al 16/10, Focus y Harbor (las salas con bloqueo) informan 56 horas disponibles y 4 bloqueadas; las demás, 60. Por instalación: Downtown 720 horas disponibles con 43,13 % de ocupación y Riverside 480 con 38,44 %. Uso por empresa: Atlas 342,5 horas, Driftwood 51,64 % de cancelaciones; Cedar no aparece porque no tiene reservas en el período. Heatmap: ocupación máxima 0 en las franjas de 08:00 y 08:30 y en las del viernes desde las 16:00. Segmentos: Atlas en `top`, Brightline y Cedar en `declining` (Cedar tenía horas en el período anterior), Cedar en `low_usage`, Driftwood en `high_cancellation`; sugerencia cruzada: lunes 08:00, lunes 08:30 y martes 08:00. Sin errores en el log.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D6 (bloqueos descontados de las horas disponibles, período obligatorio, redondeo), D7 (umbrales de los segmentos y acciones sugeridas) y D17 (respuestas de `/admin/metrics`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
