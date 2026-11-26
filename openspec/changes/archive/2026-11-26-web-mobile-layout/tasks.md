# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Navegación en pantalla angosta

Commit propuesto: `feat(web): add mobile header and bottom navigation`

- [x] 1.1 Crear el helper de tests que simula la pantalla angosta (design, decisión 6)
- [x] 1.2 Escribir los tests de "Menú de cuenta en pantalla angosta" (abrir el menú con nombre, empresa y "Cerrar sesión"; cerrar sesión con `204` muestra el login) y de "Barra de secciones inferior" (cliente en `/my-bookings` con "Mis reservas" marcada; en pantalla ancha no hay barra), y registrar el RED
- [x] 1.3 Implementar `useNarrowScreen`, el footer de `AppShell` con la navegación, el menú de cuenta y los estilos fijos (design, decisiones 1 y 2); verificar GREEN y que los tests existentes de navegación sigan en verde
- [x] 1.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Una sala por vez y selección táctil

Commit propuesto: `feat(web): show one room at a time on narrow screens`

- [x] 2.1 Escribir los tests de "Una sala por vez en pantalla angosta" (sala por defecto, elegir "Focus", mantener la sala al cambiar de fecha) y de "Selección táctil" (un toque abre el formulario de 11:00 a 11:30; un toque cancelado por desplazamiento no lo abre), y registrar el RED
- [x] 2.2 Implementar la sala elegida en `BookPage`, las pestañas y la columna única en `AvailabilityGrid`, el toque sin arrastre y la eliminación de `touch-action: none` (design, decisiones 3 y 4); verificar GREEN y que los tests de "Selección arrastrando" sigan en verde
- [x] 2.3 Aplicar los ajustes visuales de la página de reserva y de Mis reservas (design, decisión 5)
- [x] 2.4 Escribir el E2E `mobile.spec.ts` (reservar con toques en "Focus", sin desborde horizontal en `/` y `/my-bookings`, header y barra visibles con el bloque de las 19:30 por encima de la barra); verificar `pnpm e2e` en verde
- [x] 2.5 Verificar con Playwright contra la base local, en 390 × 844, el header, el menú de cuenta, la barra, las pestañas y Mis reservas, con capturas; eliminar las reservas de prueba
- [x] 2.6 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.2 | `test/layout/narrow-navigation.test.tsx` (4 tests) | No había botón "Cuenta" ni `contentinfo`, y el nombre del usuario seguía en el header. **Pasó desde el inicio:** "keeps the sections in the header and shows no bottom bar", porque describe el comportamiento actual en pantalla ancha; queda como test de regresión |
| 2.1 | `test/booking/narrow-grid.test.tsx` (6 tests) | No había `tablist` "Salas" ni pestañas, y un `pointerdown` táctil marcaba el bloque con `data-selecting`. **Pasó desde el inicio:** "opens the form for 30 minutes when a free slot is tapped", porque en jsdom el arrastre de un solo bloque ya abría el formulario; queda como test del comportamiento con el nuevo camino (`click` tras un toque) |

## Notas de implementación

- Antes del grupo 1, `test/my-bookings/cancel-booking.test.tsx` fallaba también en `main`: la reserva del fixture es el jueves 26/11 de 10:00 a 11:00 y el test usaba el reloj real, así que desde las 10:00 del 26/11 la reserva ya había empezado y "Cancelar reserva" no se ofrecía. Se fija el reloj en las 08:00 de ese día, como en los demás tests de Mis reservas, en un commit propio (`test(web): pin the clock in cancel booking tests`).

- El E2E `mobile.spec.ts` usa el proyecto `chromium` con `test.use({ viewport: 390 × 844, hasTouch: true, isMobile: true })`; reserva con `tap` en la pestaña "Focus" del día hábil siguiente.
- La verificación visual en 390 × 844 contra la base local (header, menú de cuenta, pestañas, desplazamiento hasta las 19:30, Mis reservas en "Próximas" e "Historial") mostró que el título de Mis reservas seguía en el tamaño de escritorio; se le aplicó el mismo ajuste que a la página de reserva. En 1280 px la página de reserva se ve igual que antes. No se crearon reservas en la base local.

- En DevTools (modo dispositivo), abrir el menú de cuenta hacía parpadear toda la app: el menú se posicionaba como `absolute` en el documento y, cuando quedaba fuera del borde derecho, ensanchaba la página, Chrome la reescalaba y el menú volvía a posicionarse en loop. Se reprodujo con Playwright forzando el desborde (`innerWidth` de 430 a 600 y mutaciones del DOM sin fin) y se corrigió con `floatingStrategy="fixed"`: el menú queda fijo como el header y no ensancha el documento. El E2E "the account menu opens inside the screen without widening the page" fija esa condición; con la posición `bottom-end` el desborde no se reproduce en Playwright, así que el E2E no falla sin el arreglo y queda como guarda del invariante.

## Workflow follow-up

- Actualizar D18: el change `web-mobile-layout` se intercala antes del 18 `web-admin`.
- Documentar en el README que en pantallas táctiles el rango se elige en el formulario y no arrastrando.
- Archivar el change después de su revisión.
