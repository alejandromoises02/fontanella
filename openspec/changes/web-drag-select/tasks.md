# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Rango arrastrado

Commit propuesto: `feat(web): add drag selection range`

- [x] 1.1 Escribir los unitarios de `dragRange` (hacia abajo de 08:30 a 15:30, hacia arriba de 12:00 a 10:00, corte en un bloque no libre, corte en el máximo de 120 minutos, objetivo igual al bloque presionado) y registrar el RED
- [x] 1.2 Implementar `dragRange` (design, decisión 1); verificar GREEN
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Arrastre en la grilla y formulario

Commit propuesto: `feat(web): select a booking range by dragging`

- [ ] 2.1 Escribir los tests de componentes de "Selección arrastrando" (hacia abajo con fin 16:00, hacia arriba con fin 12:30, bloque ocupado en el camino, máximo configurado, otra sala, Escape sin formulario, clic sin arrastrar con 30 minutos) con `elementFromPoint` simulado, y registrar el RED
- [ ] 2.2 Implementar los pointer events con captura, `data-room` y `data-slot` en los bloques, la marca `data-selecting`, `touch-action: none` en los libres, `endIndex` en `SlotSelection` y el fin inicial en `BookingModal` (design, decisiones 2 a 4); verificar GREEN
- [ ] 2.3 Escribir el E2E: arrastrar en una sala de 08:30 al bloque de 15:30 con `page.mouse`, ver inicio 08:30 y fin 16:00, confirmar y ver el tramo "08:30 a 16:00"; verificar `pnpm e2e` en verde
- [ ] 2.4 Verificar con Playwright contra la base local el arrastre hacia abajo y hacia arriba y el corte en un bloque ocupado, con capturas; eliminar las reservas de prueba
- [ ] 2.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/booking/drag-range.test.ts` (5 tests) | `Failed to resolve import "../../src/booking/drag-range"`: la función no existía |

## Workflow follow-up

- Actualizar D18: el change `web-drag-select` queda hecho y el 21 conserva la barra inferior.
- Documentar en el README la limitación del desplazamiento táctil sobre bloques libres.
- Archivar el change después de su revisión.
