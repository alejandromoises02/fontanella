# Design

## Context

- `ProtectedLayout` usa `AppShell` con `header={{ height: 60 }}`. El header contiene la marca, la navegación (`SECTIONS[role]` con `NavLink`) y un bloque con el nombre, la empresa y "Cerrar sesión". La página se desplaza con la ventana y el header ya es fijo.
- `BookPage` ubica Fecha e Instalación en un `Group` (Instalación con `w={220}`) y renderiza `AvailabilityGrid` con `key={facility|date}`. Por eso cualquier estado interno de la grilla se reinicia al cambiar de fecha.
- `AvailabilityGrid` arma un CSS grid con una columna por sala (`minmax(140px, 1fr)`) y `overflow-x: auto`. Los bloques libres tienen `touch-action: none` y el arrastre se resuelve con pointer events y captura (change `web-drag-select`). El clic de mouse se resuelve en `pointerup`, y el `onClick` solo actúa con `event.detail === 0`, que es el teclado.
- `test/setup.ts` simula `window.matchMedia` con `matches: false`, así que los tests actuales ven siempre la pantalla ancha.
- El prototipo aprobado está en la variante B: header con empresa y botón de cuenta, barra inferior, campos apilados y pestañas de sala.

## Goals / Non-Goals

**Goals:**

- Que en pantallas angostas la interfaz no tenga desborde horizontal ni elementos partidos.
- Que el header y la barra inferior queden fijos y solo se desplace el contenido.
- Que con el dedo se pueda desplazar la página sobre la grilla y elegir un horario con un toque.
- Que en pantallas anchas el comportamiento no cambie.

**Non-Goals:**

- Pantallas del administrador (change 18): heredan el header y la barra sin trabajo extra.
- Selección arrastrando con el dedo.

## Decisions

### 1. Un único punto de corte, resuelto en JavaScript cuando cambia el DOM

`useNarrowScreen()` envuelve `useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false })` de Mantine. 48em es el `sm` del tema, equivalente a 768 px. Se usa donde cambia la estructura (header, barra, pestañas, columnas visibles); lo puramente visual (campos apilados, tamaño del título, lista de Mis reservas) usa `@media (max-width: 47.99em)` en los CSS modules.

- *Alternativa:* renderizar las dos variantes y ocultar una con CSS (`hiddenFrom`/`visibleFrom`). Se descarta porque duplica en el DOM los enlaces de sección y "Cerrar sesión", y jsdom no aplica esos estilos: los tests verían dos elementos con el mismo nombre.
- `getInitialValueInEffect: false` evita que el primer render se pinte como pantalla ancha y después salte.

### 2. Header, barra inferior y desplazamiento

- `AppShell` recibe `footer={{ height: 64, collapsed: !narrow }}`. En pantalla angosta, la navegación se renderiza dentro de `AppShell.Footer` como dos o tres pestañas de igual ancho, con `padding-bottom: env(safe-area-inset-bottom)`. En pantalla ancha queda en el header como hoy. Hay un solo `<nav aria-label="Secciones">` a la vez.
- En pantalla angosta, el bloque del usuario se reemplaza por la empresa (si existe) y un `Menu` de Mantine cuyo botón muestra las iniciales (`aria-label="Cuenta"`). El menú muestra el nombre, la empresa y el ítem "Cerrar sesión" con el mismo `useLogout`. El menú solo se monta al abrirse, así que "Cerrar sesión" no se duplica.
- Desplazamiento: el header y el footer de `AppShell` son `position: fixed` y `AppShell.Main` recibe el relleno superior e inferior equivalente a sus alturas. Lo que se desplaza es el documento, pero visualmente solo se mueve el contenido entre las dos barras, y nada queda debajo de ellas al principio ni al final.
  - *Alternativa:* hacer de `main` un contenedor con `overflow-y: auto` y altura fija. Se descarta: el desplazamiento automático del arrastre usa `window.scrollBy`, en iOS se pierde el colapso de la barra del navegador y el gesto de volver arriba tocando la barra de estado, y la grilla tendría dos contextos de desplazamiento. El resultado visible que pide el requisito es el mismo.

### 3. Sala elegida y columnas visibles

- `BookPage` guarda `roomId` por instalación (`Record<facilityId, roomId>`) y lo pasa a la grilla junto con `onRoomChange`. Como vive fuera de la grilla, sobrevive al `key` por fecha. Si la sala guardada no está en la disponibilidad, se usa la primera.
- En pantalla angosta, `AvailabilityGrid` renderiza una fila de pestañas (`role="tablist"`, cada sala con `role="tab"`, `aria-selected`, imagen, nombre y "N personas") con `overflow-x: auto` solo en esa fila. La grilla usa como columnas solo la sala elegida (`--rooms: 1`, sin encabezado de foto) y oculta el encabezado de sala, porque la pestaña ya lo muestra.
- En pantalla ancha no hay pestañas y se ven todas las columnas, como hoy.

### 4. Toque

- `startDrag` ignora `pointerType === 'touch'` y guarda el tipo del último puntero en un `ref`.
- `onClick` de un bloque libre abre el formulario con 30 minutos cuando `event.detail === 0` (teclado) o cuando el último puntero fue táctil. Si el dedo se desliza, el navegador desplaza la página, dispara `pointercancel` y no dispara `click`, así que no se abre nada.
- Se quita `touch-action: none` de los bloques libres: ya no hace falta para el mouse y es lo que bloqueaba el desplazamiento. Con lápiz, el arrastre sigue igual que con mouse.

### 5. Ajustes visuales en pantalla angosta

- `BookPage`: el título baja a 26 px y el subtítulo a 14 px. Fecha e Instalación pasan a una columna con `width: 100%` (se quita `w={220}` en favor de una clase). La tarjeta de la grilla usa menos relleno y la columna de horas baja a 44 px con filas de 40 px, para tener un objetivo táctil más cómodo.
- `MyBookingsPage`: `.item` pasa a `flex-direction: column` con `align-items: stretch`, `.when` pierde `min-width` y la acción ocupa todo el ancho.

### 6. Tests

- `test/narrow-screen.ts` expone un helper que simula `matchMedia` con `matches: true` para la consulta angosta. Los tests nuevos lo activan, y los existentes siguen viendo la pantalla ancha.
- Componentes: menú de cuenta y cierre de sesión; barra inferior con la sección marcada; pestañas (sala por defecto, elegir otra, mantener la sala al cambiar de fecha); toque (`pointerDown` con `pointerType: 'touch'` seguido de `click` con `detail: 1` abre el formulario con 30 minutos; `pointerDown` táctil seguido de `pointerCancel` no lo abre). jsdom no aplica media queries ni desplaza, así que lo visual se verifica en el E2E.
- E2E `mobile.spec.ts` con `test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })`: reservar con `tap` en la pestaña "Focus" y en un bloque libre, sin desborde horizontal en `/` y `/my-bookings` (`scrollWidth <= clientWidth`), y header y barra visibles al desplazar hasta las 19:30, con el bloque por encima de la barra.

## Risks / Trade-offs

- [El punto de corte en JavaScript depende de `matchMedia`] → Es el mismo mecanismo que usa Mantine, con valor inicial síncrono; los tests lo simulan de forma explícita.
- [Con el dedo no hay selección de rango] → El fin se elige en la lista del formulario, igual que con el teclado. Es la limitación que se documenta en el README.
- [El desplazamiento es del documento y no de `main`] → Es visualmente equivalente, y el E2E verifica que el header y la barra quedan visibles y que el último bloque no queda tapado.
