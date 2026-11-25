# Proposal

## Why

Los clientes todavía no pueden usar la aplicación: la API permite consultar la disponibilidad y reservar (changes 7 y 8), pero la interfaz solo tiene el login y páginas provisionales. El enunciado pide que los clientes conozcan la disponibilidad de las salas de forma sencilla, reserven y entiendan el resultado de cada operación. La dirección visual ya está decidida, así que este change construye la primera pantalla real y la estructura de navegación que el change 15 difirió.

## What Changes

- **Dirección visual:** tema de Mantine con la tipografía Figtree, el azul `#2b59c3` y superficies blancas; foto de una sala de reuniones como fondo sutil de las páginas protegidas, con encabezado y tarjetas translúcidas. Las fotos se incluyen en la aplicación (licencia de Unsplash).
- **Estructura por rol** (diferida del change 15): encabezado con la navegación del rol, el nombre del usuario y su empresa, y el botón "Cerrar sesión" que usa `useLogout`.
- **Grilla de disponibilidad del día** en `/`: salas en columnas con su foto, nombre y capacidad; bloques de 30 minutos de 08:00 a 20:00 en filas, con los estados libre, ocupado, bloqueado, propio y pasado. Selector de fecha (días hábiles entre hoy y 90 días) y de instalación.
- **Formulario de reserva:** al elegir un bloque libre se abre con la sala, la fecha y el inicio precargados; el fin se elige entre los horarios que no se superponen con bloques no libres, hasta 8 horas.
- **Resultado de las operaciones:** notificación de éxito al reservar, mensaje traducido ante un rechazo (por ejemplo `409 ROOM_NOT_AVAILABLE` si otro cliente reservó antes) y actualización inmediata de la grilla en ambos casos. La grilla también se actualiza al volver a la pestaña, para reflejar cancelaciones hechas por otros.
- **Test E2E del camino de reserva** con Playwright, en el repositorio: login como cliente, reserva de un bloque libre y verificación de "Tu reserva", contra la API y una base de datos propia de los E2E. Adelanta la configuración prevista para el change 20; los changes 17 y 18 suman los E2E de sus flujos críticos.
- **Animaciones:** aparición escalonada de la grilla al cargar, línea de "Ahora" en el día actual y confirmación visual de la reserva creada. Se respeta la preferencia de movimiento reducido.

## Capabilities

### New Capabilities

- `web-booking`: consulta de la disponibilidad diaria por instalación y creación de reservas desde la interfaz del cliente.

### Modified Capabilities

- `web-session`: se agregan la navegación por rol y el botón de cierre de sesión diferidos del change 15.

## Impact

- **Código:** `apps/web` (tema, estructura por rol, página de reserva, grilla, formulario, fotos en `public/`, tests). Sin cambios en la API ni en el esquema.
- **Dependencias nuevas:** `@mantine/dates` y `dayjs` (requerida por `@mantine/dates`) para el selector de fecha, `@fontsource-variable/figtree` para incluir la tipografía en la aplicación y `@playwright/test` para el E2E.
- **Herramientas:** script `pnpm e2e`, que requiere la base de Docker Compose levantada; `pnpm test` no ejecuta los E2E. Los E2E no corren en CI en este change.
- **Supuestos:** las salas sin foto propia usan una foto genérica, sin agregar un campo de imagen a la base; las fotos se asocian por el identificador de la sala del seed. La hora se muestra en la zona de Argentina con `Intl`, sin `date-fns-tz` (D13), porque la API ya envía los bloques en ISO 8601.
- **Fuera de alcance:** selección de varios bloques arrastrando y barra inferior de confirmación (change 21); rediseño del login; mis reservas (change 17); pantallas del administrador, que siguen provisionales con la navegación nueva (changes 18 y 19).
