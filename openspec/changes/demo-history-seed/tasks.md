# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Generador de la historia

Commit propuesto: `feat(api): add demo booking history generator`

- [x] 1.1 Escribir los tests unitarios de `buildDemoHistory` sobre tres fechas de ejecución (una que cruza un cambio de mes): 12 semanas con reservas y nada desde el día de la ejecución, registros válidos según `validateBookingSchedule` salvo la regla del pasado, sin superposiciones por sala entre confirmados, bloqueo `maintenance` por instalación, autoría y cancelaciones, los cuatro patrones de empresa, franjas vacías y mismo resultado para la misma fecha; registrar el RED
- [x] 1.2 Implementar `seed/demo-history.ts` con el PRNG, el algoritmo y los identificadores de la historia (design, decisiones 2 a 4 y 6); verificar que los tests 1.1 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Persistencia y repetición

Commit propuesto: `feat(api): seed demo booking history`

- [ ] 2.1 Escribir los tests de integración de `seedDemoHistory` (inserta toda la historia, segunda ejecución el mismo día sin error y con los mismos registros, ejecución en otra fecha reemplaza la historia, reserva de un usuario ya terminada intacta y sin superposiciones) y registrar el RED
- [ ] 2.2 Implementar `seedDemoHistory` con el borrado por prefijo y la inserción por lotes con `ON CONFLICT DO NOTHING`, y la llamada desde el `main` de `demo-seed.ts` (design, decisiones 1 y 5); verificar que los tests 2.1 y los de `demo-seed` pasan (GREEN)
- [ ] 2.3 Verificar con `pnpm db:seed` contra la base local: termina sin error, una segunda ejecución también, y `GET /api/v1/admin/bookings` muestra la historia de las últimas semanas con reservas canceladas y bloqueos
- [ ] 2.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/seed/demo-history.test.ts` (33 tests sobre tres fechas) | `Cannot find module` para `demo-history.js`: no existía el generador |

## Notas de implementación

- El catálogo (instalaciones, salas, empresas y usuarios) se extrajo de `demo-seed.ts` a `demo-catalog.ts` para que el generador lo use sin una importación circular; `seedDemoData` no cambió y sus tests siguen en verde.
- Márgenes medidos con el generador sobre 120 fechas de ejecución consecutivas: Brightline cae como máximo al 27 % de sus horas previas (umbral 50 %), Atlas tiene al menos 2,6 veces las horas de la segunda empresa en las últimas 4 semanas, Driftwood cancela como mínimo el 49 % (umbral 30 %), y la historia tiene entre 1.029 y 1.049 registros.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D18 (change 13: 12 semanas relativas a la ejecución, una empresa por segmento de D7, franjas vacías, prefijo de identificadores de la historia).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
