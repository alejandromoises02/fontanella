# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Rango arrastrado

Commit propuesto: `feat(web): add drag selection range`

- [x] 1.1 Escribir los unitarios de `dragRange` (hacia abajo de 08:30 a 15:30, hacia arriba de 12:00 a 10:00, corte en un bloque no libre, corte en el máximo de 120 minutos, objetivo igual al bloque presionado) y registrar el RED
- [x] 1.2 Implementar `dragRange` (design, decisión 1); verificar GREEN
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Arrastre en la grilla y formulario

Commit propuesto: `feat(web): select a booking range by dragging`

- [x] 2.1 Escribir los tests de componentes de "Selección arrastrando" (hacia abajo con fin 16:00, hacia arriba con fin 12:30, bloque ocupado en el camino, máximo configurado, otra sala, Escape sin formulario, clic sin arrastrar con 30 minutos) con `elementFromPoint` simulado, y registrar el RED
- [x] 2.2 Implementar los pointer events con captura, `data-room` y `data-slot` en los bloques, la marca `data-selecting`, `touch-action: none` en los libres, `endIndex` en `SlotSelection` y el fin inicial en `BookingModal` (design, decisiones 2 a 4); verificar GREEN
- [x] 2.3 Escribir el E2E: arrastrar en una sala de 08:30 al bloque de 15:30 con `page.mouse`, ver inicio 08:30 y fin 16:00, confirmar y ver el tramo "08:30 a 16:00"; verificar `pnpm e2e` en verde
- [x] 2.4 Verificar con Playwright contra la base local el arrastre hacia abajo y hacia arriba y el corte en un bloque ocupado, con capturas; eliminar las reservas de prueba
- [x] 2.5 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/booking/drag-range.test.ts` (5 tests) | `Failed to resolve import "../../src/booking/drag-range"`: la función no existía |
| 2.1 | `test/booking/drag-select.test.tsx` (8 tests) | La grilla no respondía a `pointerdown`/`pointermove`/`pointerup`: el formulario no se abría con el rango y no había bloques con `data-selecting`. **Pasó desde el inicio:** "discards the selection with Escape", porque sin arrastre el formulario nunca se abría; queda como test del comportamiento |
| 2.3 | `apps/web/e2e/drag-select.spec.ts` | Con la ventana de 720 px el fin quedaba en 12:30 en lugar de 16:00: el bloque de las 15:30 estaba fuera de la vista y `elementFromPoint` no lo alcanzaba. Se agregó el desplazamiento automático (design, decisión 2b) |

## Notas de implementación

- El clic de mouse ahora se resuelve en `pointerup` (un arrastre sin movimiento abre el formulario con 30 minutos); el `onClick` de los bloques libres solo actúa con `event.detail === 0`, que es el clic de teclado (Enter o espacio), para no abrir el formulario dos veces.
- El E2E arrastra hasta el borde inferior, espera a que el bloque de las 15:30 sea visible, sale del borde para que el desplazamiento se detenga y recién entonces apunta al bloque: con el puntero todavía en el borde, la página seguía bajando entre la medición y el movimiento y el fin quedaba en 16:30. Pasa dos veces seguidas.
- Verificado con Playwright contra la base local (jueves 3): hacia abajo de 08:30 a 15:30 con fin 16:00 y el rango marcado con "08:30 a 16:00" mientras se arrastra; hacia arriba de 12:00 a 10:00 con inicio 10:00 y fin 12:30; con Boardroom reservada a las 11:00, de 09:00 a 13:00 con fin 11:00. La reserva de prueba se canceló.

## Workflow follow-up

- Actualizar D18: el change `web-drag-select` queda hecho y el 21 conserva la barra inferior.
- Documentar en el README la limitación del desplazamiento táctil sobre bloques libres.
- Archivar el change después de su revisión.
