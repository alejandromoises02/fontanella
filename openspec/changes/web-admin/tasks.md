# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. "Cerrar sesión" en rojo

Commit propuesto: `feat(web): show the logout action in red`

- [x] 1.1 Escribir el test de "Color de cierre de sesión" (header en pantalla ancha y menú de cuenta en pantalla angosta) y registrar el RED
- [x] 1.2 Cambiar el botón del header a rojo (design, decisión 6); verificar GREEN y los tests de cierre de sesión existentes
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Listado global con filtros

Commit propuesto: `feat(web): list all bookings for the administrator`

- [x] 2.1 Crear `test/admin-fixtures.ts` con los handlers de la API de administración (design, decisión 7)
- [x] 2.2 Escribir los tests de "Listado global de reservas", "Datos de cada registro del listado", "Filtros del listado" (incluido "Desde" vacío) y "Listado en pantalla angosta", y registrar el RED
- [x] 2.3 Implementar la página, los filtros en la URL, `useAdminBookings`, la tabla, la lista apilada, `formatShortDate` y `BLOCK_TYPE_LABELS` (design, decisiones 1 a 4); verificar GREEN
- [x] 2.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde
- [x] 2.5 Escribir el test de "Día actual en los calendarios de los filtros", registrar el RED y resaltar el día actual en Desde y Hasta con el color de la marca; verificar GREEN
- [x] 2.6 Escribir los tests de "Reserva realizada" y "Filtro de estado" (Realizada con todo el historial hasta hoy, Confirmada desde hoy aunque Desde sea anterior), registrar el RED e implementar el estado derivado y su filtro; verificar GREEN
- [x] 2.7 Mostrar las notas de los bloqueos en la tabla y en la lista apilada: ampliar los tests de "Bloqueo por mantenimiento" y de pantalla angosta, registrar el RED e implementar; verificar GREEN

## 3. Cancelación con motivo

Commit propuesto: `feat(web): cancel bookings with a reason as administrator`

- [x] 3.1 Escribir los tests de "Cancelación con motivo" y "Motivo obligatorio en la interfaz", y registrar el RED
- [x] 3.2 Implementar el formulario de cancelación y `useCancelAdminBooking`; verificar GREEN
- [x] 3.3 Escribir el E2E `admin.spec.ts` (el cliente reserva, el administrador cancela con motivo y el cliente la ve cancelada por la administración con ese motivo); verificar `pnpm e2e` en verde
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## 4. Bloqueo de salas

Commit propuesto: `feat(web): block rooms from the admin bookings page`

- [x] 4.1 Escribir los tests de "Bloqueo de salas" (bloquear por mantenimiento, fines posibles desde las 19:00, sala ocupada con el formulario abierto) y registrar el RED
- [x] 4.2 Implementar el formulario de bloqueo, `argentinaDateTime` y `useCreateBlock` (design, decisión 5); verificar GREEN
- [x] 4.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde
- [x] 4.4 Escribir los tests de "Horarios disponibles para bloquear" (pasados del día, ya bloqueados, fines contiguos) y registrar el RED; tomar Inicio y Fin de `GET /availability` con `endOptions`, invalidar la disponibilidad al bloquear o cancelar; verificar GREEN
- [x] 4.5 Escribir los tests de "Cancelación de bloqueos" y "Legibilidad del listado", registrar el RED e implementar el texto del formulario y la notificación de bloqueos, las notas resumidas con "Ver más" y las insignias y fechas sin cortes; verificar GREEN

## 5. Empresas

Commit propuesto: `feat(web): manage companies from the admin interface`

- [x] 5.1 Escribir los tests de "Listado de empresas", "Alta de empresas en la interfaz", "Baja con vista previa" y "Empresas en pantalla angosta", y registrar el RED
- [x] 5.2 Implementar la página, el alta, la confirmación de baja y sus hooks; verificar GREEN
- [x] 5.3 Verificar con Playwright contra la base local, en 1280 px y en 390 px, el listado, los filtros, la cancelación, el bloqueo y las empresas, con capturas; revertir los datos de prueba (cancelaciones, bloqueos y empresas creadas)
- [x] 5.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## 6. La API rechaza cancelar lo que ya empezó

Commit propuesto: `feat(api): reject cancelling started bookings as administrator`

- [x] 6.1 Actualizar los tests de la cancelación del administrador (caso de uso, repositorio y HTTP) al escenario "Reserva ya iniciada" con `422 BOOKING_ALREADY_STARTED` y la reserva confirmada, y registrar el RED
- [x] 6.2 Usar `assertCancellable` en `cancelBookingAsAdmin` y agregar `starts_at > now` a `cancelAsAdmin` (design, decisión 8); verificar GREEN
- [x] 6.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 7. La interfaz ofrece cancelar solo antes del inicio

Commit propuesto: `feat(web): offer cancelling only bookings that have not started`

- [x] 7.1 Escribir el test de "Reserva que ya empezó" (en curso y terminada sin "Cancelar") y registrar el RED
- [x] 7.2 Ofrecer "Cancelar" solo con `startsAt` posterior a la hora actual (design, decisión 8); verificar GREEN
- [x] 7.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
| ----- | ---- | ---------------- |
| 1.1 | `test/layout/protected-layout.test.tsx` "shows the logout button in red in the header" | El botón del header tenía `--button-color` gris. **Pasó desde el inicio:** la aserción del menú de cuenta en `narrow-navigation.test.tsx`, porque ese ítem ya era rojo; queda como test del comportamiento |
| 2.2 | `test/admin/admin-bookings.test.tsx` (13 tests) | `/admin` mostraba el marcador de posición: no había tabla "Reservas", filtros ni consultas a `GET /admin/bookings` |
| 2.5 | `test/admin/admin-bookings.test.tsx` "highlights today in the "Desde" and "Hasta" calendars" | El día actual no tenía `data-highlight-today`. Un primer intento buscaba el día por nombre y fallaba por no encontrarlo (los días no tenían nombre accesible); se agregó `getDayAriaLabel` como en `DateField` para que el RED fallara por la razón correcta |
| 2.6 | `test/admin/admin-bookings.test.tsx` "Completed bookings" (3 tests) | Una reserva que ya había empezado se mostraba "Confirmada", y el filtro Estado no tenía "Realizada" ni ajustaba el rango de fechas de "Confirmada" |
| 2.7 | `test/admin/admin-bookings.test.tsx` "shows a block with its type instead of a company" y "stacks the records and counts the chosen filters" | El listado no mostraba `notes`: el motivo de un bloqueo no se veía en ninguna parte de la interfaz |
| 3.1 | `test/admin/admin-cancel.test.tsx` (5 tests) | No había botón "Cancelar" ni formulario con motivo. **Pasó desde el inicio:** "does not offer to cancel a cancelled record", porque no existía ningún botón; queda como test del comportamiento |
| 4.1 | `test/admin/admin-block.test.tsx` (3 tests) | No había botón "Bloquear sala" ni formulario de bloqueo |
| 4.4 | `test/admin/admin-block.test.tsx` (3 tests) | Inicio ofrecía de 08:00 a 19:30 sin mirar la disponibilidad: horarios pasados del día y tramos bloqueados. El escenario de fines contiguos se corrigió en el spec y en el test: con un bloqueo desde las 18:30, un bloqueo desde las 17:00 puede terminar a las 18:30 porque no se superponen |
| 4.5 | `test/admin/admin-cancel.test.tsx` "names the block in the form and in the confirmation" y `admin-bookings.test.tsx` "summarizes long notes..." | El formulario decía "Cancelar reserva" y avisaba a la empresa en un bloqueo; las notas largas no tenían "Ver más" |
| 5.1 | `test/admin/companies.test.tsx` (7 tests) | `/admin/companies` mostraba el marcador de posición: no había lista "Empresas", alta ni baja |
| 6.1 | `cancel-booking-as-admin.test.ts`, `admin-booking-queries.test.ts` y `http/admin-bookings.test.ts` (4 tests) | La API cancelaba una reserva que ya había empezado (`200` y `status` `cancelled`). Los tests anteriores "cancels a booking that already started" se reemplazaron porque el requisito cambió: una reserva iniciada se considera cumplida |
| 7.1 | `test/admin/admin-cancel.test.tsx` "does not offer to cancel a booking that already started or ended" | La reserva en curso y la terminada ofrecían "Cancelar". El fixture por defecto pasó de las 11:30 a las 14:00 para seguir siendo una reserva futura con el reloj fijado a las 12:00 |

## Notas de implementación

- `Textarea` con `autosize` falla en jsdom (usa `document.fonts`); el motivo usa un alto fijo de 3 filas.
- "Empresas en pantalla angosta" es solo CSS y jsdom no aplica media queries: lo cubre el E2E "on a phone › the admin pages stack their content without overflowing", que abre `/admin?from=` para no depender de los datos de otro test.
- La verificación visual contra la base local (1280 px y 390 px, sin confirmar formularios, así que no hubo datos que revertir) llevó a: contenedor `lg` en Reservas (con `xl` el título quedaba pegado al borde), anchos de filtros para que entren en una línea, y el mismo formato de fecha corta en los filtros que en la tabla.

- Con el E2E de administración, la suite llegaba a 11 inicios de sesión por minuto y superaba el límite de 10 por minuto del login de la API (`429` en el último). Se reutilizan las sesiones: el proyecto `setup` (`e2e/auth.setup.ts`) inicia sesión una vez como cliente y otra como administrador por la interfaz, guarda cada `storageState` en `e2e/.auth/` (excluido de git) y los specs lo declaran con `test.use({ storageState })`. El E2E de cancelación usa dos contextos (cliente y administrador) en lugar de cerrar e iniciar sesión. La suite pasa de 11 a 2 inicios de sesión; dos corridas completas seguidas en verde. El límite del login de la API no cambia.

## Workflow follow-up

- Actualizar D18: el change 18 queda hecho.
- Documentar en el README que el filtro por empresa ofrece solo las empresas activas.
- Archivar el change después de su revisión.
