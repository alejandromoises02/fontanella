# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Tema, fotos y estructura por rol

Commit propuesto: `feat(web): add theme and role layout`

- [x] 1.1 Escribir los tests de "Navegación por rol" y "Botón de cierre de sesión" de `web-session` (nombre, empresa, secciones del rol, sección marcada, cliente sin secciones de administración, cerrar sesión lleva al login) y los unitarios de `roomPhotoFor` (sala del seed y genérica), y registrar el RED
- [x] 1.2 Agregar `@fontsource-variable/figtree`, descargar y optimizar las fotos en `apps/web/public/rooms/`, crear el tema y `RoomBackdrop`, `roomPhotos` con `roomPhotoFor`, y `ProtectedLayout` con las secciones por rol dentro de cada `RequireRole` (design, decisiones 1 a 3); verificar que los tests 1.1 y los del change 15 pasan (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Grilla de disponibilidad

Commit propuesto: `feat(web): add availability grid`

- [ ] 2.1 Escribir los tests de `web-booking` sobre la grilla (estados de los bloques y solo `free` elegible, hora de Argentina, datos de cada sala con imagen propia y genérica, apertura en el día hábil actual o el siguiente y en la primera instalación, cambio de instalación, fechas no elegibles, línea "Ahora" en el día actual y no en otro con `vi.setSystemTime`, error con "Reintentar") y los unitarios de `formatTime` y `todayInArgentina`, y registrar el RED
- [ ] 2.2 Agregar `@mantine/dates` y `dayjs`; implementar `useFacilities`, `useAvailability`, `BookPage` con fecha e instalación en la URL, `AvailabilityGrid`, `NowIndicator` y la aparición escalonada con `prefers-reduced-motion` (design, decisiones 4, 5 y 7); verificar que los tests 2.1 pasan (GREEN)
- [ ] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Formulario y confirmación de la reserva

Commit propuesto: `feat(web): add booking form`

- [ ] 3.1 Escribir los unitarios de `endOptions` (hasta el siguiente bloque no libre, tope de 8 horas, último bloque del día) y los tests de `web-booking` sobre el formulario y la confirmación (fines posibles con 30 minutos seleccionado, cerrar sin enviar, reserva exitosa con el body enviado, notificación y grilla actualizada, `409 ROOM_NOT_AVAILABLE` con mensaje y grilla actualizada, nueva consulta al recuperar el foco), y registrar el RED
- [ ] 3.2 Implementar `endOptions`, `BookingModal`, `useCreateBooking` con la notificación de éxito, la invalidación de `['availability']` y el pulso de confirmación (design, decisiones 6 y 7); verificar que los tests 3.1 pasan (GREEN)
- [ ] 3.3 Verificar en el navegador con `pnpm dev:api` y `pnpm dev:web` contra la base local: fondo y fotos, navegación y cierre de sesión, grilla de hoy con la línea "Ahora", cambio de fecha e instalación, reserva exitosa, reserva rechazada desde dos pestañas sobre el mismo bloque, y movimiento reducido activado en el sistema; eliminar las reservas de prueba al terminar
- [ ] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 4. E2E del camino de reserva

Commit propuesto: `test(web): add booking e2e`

- [ ] 4.1 Agregar `@playwright/test`, `playwright.config.ts` con los dos `webServer`, `e2e/start-api.sh` con la base `fontanella_e2e`, `API_PROXY_TARGET` en `vite.config.ts`, la exclusión de `e2e/` en Vitest y el script `pnpm e2e` (design, decisión 10); verificar que `pnpm e2e` levanta ambos servidores sin tocar la base de desarrollo
- [ ] 4.2 Escribir el E2E: login como cliente desde el selector, navegación a `/?date=<próximo día hábil>`, elección del primer bloque libre, confirmación y verificación de "Reserva confirmada" y de "Tu reserva" en la grilla; verificar que pasa dos veces seguidas (la base se recrea en cada corrida)
- [ ] 4.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` y `pnpm e2e` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/layout/protected-layout.test.tsx` (3 tests), `test/booking/room-photos.test.ts` (2 tests) | `Unable to find role="navigation" and name "Secciones"` y `Unable to find role="button" and name "Cerrar sesión"`: no existía el layout; `Failed to resolve import "../../src/booking/room-photos"` |

## Notas de implementación

- Fotos de Unsplash (licencia que permite el uso sin atribución) descargadas en 800 x 320 para las salas y la genérica, y en 1920 x 1200 para el fondo; pesan entre 40 KB y 300 KB.
- `ProtectedLayout` se insertó como ruta de layout dentro de cada `RequireRole`; las rutas no cambiaron.
- `PlaceholderPage` ahora usa un `Container` con márgenes: al quedar dentro del layout, el título se pegaba al borde (visto con Playwright).
- `vite build` avisa que el bundle supera 500 kB; no bloquea y se puede resolver con división de código si hace falta.

## Workflow follow-up

- Registrar en el change 21 la selección arrastrando y la barra inferior de confirmación del prototipo.
- Documentar en el README la limitación de las fotos por identificador y la mejora de `image_url`.
- Archivar el change después de la revisión del desarrollador.
