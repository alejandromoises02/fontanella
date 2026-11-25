# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Tema, fotos y estructura por rol

Commit propuesto: `feat(web): add theme and role layout`

- [x] 1.1 Escribir los tests de "Navegación por rol" y "Botón de cierre de sesión" de `web-session` (nombre, empresa, secciones del rol, sección marcada, cliente sin secciones de administración, cerrar sesión lleva al login) y los unitarios de `roomPhotoFor` (sala del seed y genérica), y registrar el RED
- [x] 1.2 Agregar `@fontsource-variable/figtree`, descargar y optimizar las fotos en `apps/web/public/rooms/`, crear el tema y `RoomBackdrop`, `roomPhotos` con `roomPhotoFor`, y `ProtectedLayout` con las secciones por rol dentro de cada `RequireRole` (design, decisiones 1 a 3); verificar que los tests 1.1 y los del change 15 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Grilla de disponibilidad

Commit propuesto: `feat(web): add availability grid`

- [x] 2.1 Escribir los tests de `web-booking` sobre la grilla (estados de los bloques y solo `free` elegible, hora de Argentina, datos de cada sala con imagen propia y genérica, apertura en el día hábil actual o el siguiente y en la primera instalación, cambio de instalación, fechas no elegibles, línea "Ahora" en el día actual y no en otro con `vi.setSystemTime`, error con "Reintentar") y los unitarios de `formatTime` y `todayInArgentina`, y registrar el RED
- [x] 2.2 Agregar `@mantine/dates` y `dayjs`; implementar `useFacilities`, `useAvailability`, `BookPage` con fecha e instalación en la URL, `AvailabilityGrid`, `NowIndicator` y la aparición escalonada con `prefers-reduced-motion` (design, decisiones 4, 5 y 7); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Formulario y confirmación de la reserva

Commit propuesto: `feat(web): add booking form`

- [x] 3.1 Escribir los unitarios de `endOptions` (hasta el siguiente bloque no libre, tope de 8 horas, último bloque del día) y los tests de `web-booking` sobre el formulario y la confirmación (fines posibles con 30 minutos seleccionado, cerrar sin enviar, reserva exitosa con el body enviado, notificación y grilla actualizada, `409 ROOM_NOT_AVAILABLE` con mensaje y grilla actualizada, nueva consulta al recuperar el foco), y registrar el RED
- [x] 3.2 Implementar `endOptions`, `BookingModal`, `useCreateBooking` con la notificación de éxito, la invalidación de `['availability']` y el pulso de confirmación (design, decisiones 6 y 7); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar en el navegador con `pnpm dev:api` y `pnpm dev:web` contra la base local: fondo y fotos, navegación y cierre de sesión, grilla de hoy con la línea "Ahora", cambio de fecha e instalación, reserva exitosa, reserva rechazada desde dos pestañas sobre el mismo bloque, y movimiento reducido activado en el sistema; eliminar las reservas de prueba al terminar
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 4. E2E del camino de reserva

Commit propuesto: `test(web): add booking e2e`

- [x] 4.1 Agregar `@playwright/test`, `playwright.config.ts` con los dos `webServer`, `e2e/start-api.sh` con la base `fontanella_e2e`, `API_PROXY_TARGET` en `vite.config.ts`, la exclusión de `e2e/` en Vitest y el script `pnpm e2e` (design, decisión 10); verificar que `pnpm e2e` levanta ambos servidores sin tocar la base de desarrollo
- [x] 4.2 Escribir el E2E: login como cliente desde el selector, navegación a `/?date=<próximo día hábil>`, elección del primer bloque libre, confirmación y verificación de "Reserva confirmada" y de "Tu reserva" en la grilla; verificar que pasa dos veces seguidas (la base se recrea en cada corrida)
- [x] 4.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/layout/protected-layout.test.tsx` (3 tests), `test/booking/room-photos.test.ts` (2 tests) | `Unable to find role="navigation" and name "Secciones"` y `Unable to find role="button" and name "Cerrar sesión"`: no existía el layout; `Failed to resolve import "../../src/booking/room-photos"` |
| 2.1 | `test/booking/time.test.ts` (6 tests), `test/booking/book-page.test.tsx` (9 tests) | `Failed to resolve import "../../src/booking/time"` y `Unable to find role="region" and name "Disponibilidad"`: no existían la página ni los helpers de fecha. Los tests de rutas, login, sesión vencida y logout fallaban porque buscaban el título provisional "Reservar"; se cambiaron a "Reservar una sala" porque la página provisional fue reemplazada (test que ya no reflejaba la pantalla) |
| 3.1 | `test/booking/end-options.test.ts` (3 tests), `test/booking/booking-form.test.tsx` (5 tests) | `Failed to resolve import "../../src/booking/end-options"` y `Unable to find role="dialog" and name "Reservar Boardroom"`: no existían el formulario ni el cálculo de fines. **Pasó desde el inicio:** "vuelve a consultar al recuperar el foco", porque TanStack Query ya lo hace por defecto (`refetchOnWindowFocus`); queda como test que fija ese comportamiento |
| 4.2 | `apps/web/e2e/booking.spec.ts` | Sin RED natural: el E2E cubre comportamiento ya implementado en los grupos 1 a 3. Para comprobar que no es un test vacío se rompió a propósito una expectativa (buscar "Reserva de otra empresa" en lugar de "Tu reserva"): falló con `element(s) not found` y se restauró |

## Notas de implementación

- Fotos de Unsplash (licencia que permite el uso sin atribución) descargadas en 800 x 320 para las salas y la genérica, y en 1920 x 1200 para el fondo; pesan entre 40 KB y 300 KB.
- `ProtectedLayout` se insertó como ruta de layout dentro de cada `RequireRole`; las rutas no cambiaron.
- `PlaceholderPage` ahora usa un `Container` con márgenes: al quedar dentro del layout, el título se pegaba al borde (visto con Playwright).
- `vite build` avisa que el bundle supera 500 kB; no bloquea y se puede resolver con división de código si hace falta.
- Los tests buscaban el `Select` de instalación con el rol `textbox`; en Mantine 9 el input expone `combobox`. Se corrigió el test (la consulta estaba mal, no el componente).
- Los bloqueos se rotulan "Bloqueado" y no "Mantenimiento" como en el prototipo: la disponibilidad no expone el tipo de bloqueo (spec `room-availability`).
- `MSW` arranca con handlers por defecto de instalaciones y disponibilidad, porque la página de inicio del cliente ahora los consulta en todos los tests que la abren.
- Verificado con Playwright contra la base local: hoy a las 19:52 todos los bloques en pasado y la línea "Ahora 19:52" sobre el último bloque; mañana todos libres (el seed solo tiene historial pasado), con las fotos de Boardroom, Focus y Studio.
- Ajustes pedidos por el desarrollador al revisar la grilla: la semana del calendario empieza en domingo; el calendario tiene un botón "Cerrar calendario" además del clic afuera (se reemplazó `DatePickerInput` por un `Popover` con `DatePicker`); y se eliminó un parpadeo al cargar. El parpadeo tenía dos causas: las celdas entraban con `translateY(4px)`, que dentro de un contenedor con `overflow-x: auto` mostraba por un instante un scroll vertical y cambiaba el ancho, y la tarjeta crecía del loader a la grilla. Ahora las celdas solo animan la opacidad, la tarjeta reserva su altura final (1042 px) mientras carga y `placeholderData: keepPreviousData` mantiene la grilla al cambiar de fecha. Tests agregados: cerrar el calendario con su botón y conservar la grilla mientras carga otra fecha. Medido con Playwright: el tamaño de la tarjeta no cambia durante la carga y no aparece scroll vertical.
- El pulso de confirmación se hizo con un destello de brillo (`filter`) y no con `scale`: escalar una celda dentro del contenedor con `overflow-x: auto` reproduciría el scroll momentáneo corregido en el grupo 2.
- Un `401` al reservar no muestra una segunda notificación: ya lo informa el manejo global de sesión vencida.
- Tarea 3.3 verificada con Playwright contra la base local (viernes 27): reserva de Boardroom de 10:00 a 11:00 con "Reserva confirmada" y la grilla en "Tu reserva"; dos pestañas de Brightline Studio sobre Studio a las 14:00, la segunda recibe "La sala ya está reservada en ese horario." con su referencia y su grilla pasa a mostrar "Tu reserva"; otra empresa ve ese bloque ocupado; con movimiento reducido la animación de las celdas es `none`. Las tres reservas de prueba se cancelaron al terminar (`200`).
- E2E: `start-api.sh` lee el usuario, la contraseña y el puerto del contenedor de Docker Compose (`printenv`, `docker compose port`) en lugar de asumirlos. Corrido dos veces seguidas: pasa en 9,3 s y 5,5 s; la base de desarrollo mantuvo sus 1040 reservas y `fontanella_e2e` queda con la única reserva futura del test. Chromium se instala con `pnpm exec playwright install chromium` en la caché del usuario. Los archivos de configuración de Node (`vite.config.ts`, `playwright.config.ts`, `e2e/`) tienen su propio `tsconfig.node.json` con los tipos de Node, para no exponerlos al código del navegador.

## Workflow follow-up

- Registrar en el change 21 la selección arrastrando y la barra inferior de confirmación del prototipo.
- Documentar en el README cómo correr `pnpm e2e` (Docker levantado, `playwright install chromium`, puertos 3100 y 5174).
- Documentar en el README la limitación de las fotos por identificador y la mejora de `image_url`.
- Archivar el change después de la revisión del desarrollador.
