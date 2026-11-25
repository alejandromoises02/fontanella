# Design

## Context

- `apps/web` ya tiene el cliente de la API, la sesión, las guardas, `useLogout` y páginas provisionales (change 15). `RequireRole` renderiza un `Outlet` sin layout.
- `GET /api/v1/facilities` devuelve las instalaciones con sus salas; `GET /api/v1/availability?date&facilityId` devuelve 24 bloques por sala con `startsAt` en UTC y su estado; `POST /api/v1/bookings` crea la reserva (specs `room-availability` y `booking-creation`).
- El seed tiene 2 instalaciones (Downtown, Riverside) y 5 salas con identificadores fijos.
- La dirección visual elegida es el prototipo `C` adaptado: Mantine con Figtree, azul `#2b59c3`, foto de sala de fondo con velo claro, encabezado y tarjeta translúcidos, foto por sala en el encabezado de cada columna.

## Goals / Non-Goals

**Goals:**

- Un único tema y un único sistema de estilos (D13): tema de Mantine más CSS Modules, sin estilos en línea.
- La grilla depende solo de los datos de la API; las reglas de horario se reutilizan desde los bloques que devuelve la API, sin duplicar las de D11 en el cliente salvo el límite de 8 horas del formulario.

**Non-Goals:**

- Selección arrastrando y barra inferior (change 21).
- Rediseñar el login; sigue con los componentes de Mantine, ahora con el tema nuevo.

## Decisions

### 1. Tema y fondo

`createTheme` con `fontFamily: 'Figtree'`, un color primario propio generado a partir de `#2b59c3` (10 tonos) y `defaultRadius: 'md'`. Figtree se incluye con `@fontsource-variable/figtree`, sin depender de Google Fonts en ejecución.

El fondo es un componente `RoomBackdrop` en el layout protegido: una imagen a pantalla completa con `object-fit: cover`, saturación completa y un velo con degradado de `rgb(245 247 250 / 0.28)` a `0.55`. El encabezado y las tarjetas usan fondo blanco translúcido con `backdrop-filter: blur`.

- *Alternativa:* fondo solo en la página de reserva. Se descarta: el prototipo aprobado lo muestra como identidad de toda la aplicación.

### 2. Fotos de salas

Las fotos viven en `apps/web/public/rooms/` (5 salas, una genérica y el fondo), descargadas de Unsplash en 1200 px y optimizadas. Un mapa `roomPhotos: Record<string, string>` asocia el identificador de la sala con su archivo; `roomPhotoFor(roomId)` devuelve la genérica para cualquier otro identificador.

- *Alternativa:* agregar `image_url` a `rooms`. Se descarta para esta versión: cambia el esquema, la API y el seed, y no hay interfaz para cargar imágenes. Queda como mejora documentada.

### 3. Layout por rol

`ProtectedLayout` compone `AppShell` con el encabezado (marca, navegación del rol con `NavLink` de React Router, usuario, empresa y "Cerrar sesión") y el `RoomBackdrop`. Las secciones de cada rol se declaran en un arreglo (`clientSections`, `adminSections`). En el árbol de rutas, cada `RequireRole` envuelve su `ProtectedLayout` sin cambiar las rutas existentes.

### 4. Fecha y zona horaria

- La fecha seleccionada es un string `YYYY-MM-DD` en la URL (`/?date=2026-11-26&facility=<id>`), para que recargar mantenga la vista.
- `todayInArgentina()` y `formatTime(iso)` usan `Intl.DateTimeFormat` con `timeZone: 'America/Argentina/Buenos_Aires'`. La API envía los bloques en UTC, así que no hace falta convertir fechas locales a UTC en el cliente: el `startsAt` del bloque se envía tal cual y el `endsAt` es el inicio del último bloque más 30 minutos.
- `DatePickerInput` de `@mantine/dates` con `minDate` hoy, `maxDate` hoy + 90 y `excludeDate` para sábados y domingos.

- *Alternativa:* `date-fns-tz` (D13). Se descarta para este change: con `Intl` alcanza y se evita una dependencia.

### 5. Consulta de disponibilidad

`useAvailability(date, facilityId)` con la clave `['availability', facilityId, date]`. TanStack Query vuelve a consultar al recuperar el foco por defecto (`refetchOnWindowFocus`), lo que cubre "Disponibilidad actualizada". Tras crear una reserva, con éxito o con error, se invalida `['availability']`.

### 6. Formulario de reserva

`Modal` de Mantine con sala, fecha e inicio como texto y un `Select` para el fin. `endOptions(slots, startIndex)` recorre los bloques desde el elegido mientras sean `free` y hasta 16 bloques (8 horas), y devuelve los fines posibles. Es una función pura con tests unitarios.

`useCreateBooking` es una mutación sobre `POST /bookings`. Con éxito muestra una notificación verde "Reserva confirmada" con "Sala, de HH:MM a HH:MM"; con error usa `notifyError`. Ambos caminos cierran el modal e invalidan la disponibilidad.

### 7. Animaciones

CSS Modules con `@keyframes`, sin librerías:

- Aparición escalonada de las celdas: `animation-delay` calculado con una variable CSS `--i` por celda (28 ms por celda, tope de 600 ms).
- Línea "Ahora": se dibuja de izquierda a derecha y su punto late. Su posición se calcula por fila (bloque actual) y fracción de minutos.
- Confirmación: las celdas que pasan a `own` después de una reserva creada en la sesión reciben `data-confirmed` y un pulso breve.
- `@media (prefers-reduced-motion: reduce)` desactiva todas las animaciones.

### 8. Organización

```
theme/      theme, RoomBackdrop
layout/     ProtectedLayout, secciones por rol
booking/    BookPage, AvailabilityGrid, NowIndicator, BookingModal,
            useFacilities, useAvailability, useCreateBooking,
            end-options, time (Intl), room-photos
```

### 9. Tests

Tests de componentes con `renderApp` y MSW (fixtures de disponibilidad con los cinco estados) y unitarios de `endOptions`, `formatTime` y `roomPhotoFor`. La línea "Ahora" se prueba con `vi.setSystemTime`. Las animaciones no se prueban; se verifican en el navegador.

### 10. E2E con Playwright

- `@playwright/test` en `apps/web`, con `playwright.config.ts` y los tests en `apps/web/e2e/`. Navegador Chromium instalado con `playwright install chromium` (queda en la caché del usuario, fuera del repositorio).
- **Base propia:** `e2e/start-api.sh` recrea la base `fontanella_e2e` en el contenedor de Docker Compose, ejecuta las migraciones y el seed, y arranca la API en el puerto 3100 con `AUTH_MODE=demo`. La base de desarrollo no se toca.
- **Servidores:** `webServer` de Playwright levanta esa API y Vite en el puerto 5174; Vite lee `API_PROXY_TARGET` para apuntar el proxy a la API de E2E (por defecto, `http://127.0.0.1:3000`).
- **Fecha:** el test navega a `/?date=<próximo día hábil>` para no depender de la hora actual, y elige el primer bloque libre de una sala.
- `pnpm test` excluye `e2e/`; el script `pnpm e2e` de la raíz ejecuta Playwright.

- *Alternativa:* Testcontainers también para los E2E. Se descarta: obliga a levantar la API desde el proceso de Playwright con una URL que recién existe al iniciar el contenedor; con la base de Docker Compose ya disponible el arranque es directo.

## Risks / Trade-offs

- [`backdrop-filter` tiene costo en equipos lentos] → Se usa en dos superficies (encabezado y tarjeta) y la imagen de fondo es fija, sin animación continua.
- [Fotos asociadas por identificador del seed] → Una sala creada después muestra la imagen genérica; documentado como limitación con la mejora de `image_url`.
- [La grilla con 24 filas por 3 salas puede quedar alta] → La tarjeta tiene altura natural y la página hace scroll; en pantallas chicas las columnas se desplazan horizontalmente.
- [El E2E depende de Docker y de los puertos 3100 y 5174 libres] → Documentado en el README; el error de arranque lo informa Playwright al no responder el `webServer`.
- [Diferencias de zona horaria en los tests] → `formatTime` siempre fija `timeZone`, y los tests usan fechas ISO con `Z`.
