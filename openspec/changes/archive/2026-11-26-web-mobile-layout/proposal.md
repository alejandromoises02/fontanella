# Proposal

## Why

En un teléfono, la interfaz del cliente no se puede usar bien. El header se desarma: "Mis reservas" se parte en dos líneas y los datos del usuario quedan superpuestos con "Cerrar sesión". La grilla corta la tercera sala sin indicar que hay más. Además, las celdas libres bloquean el desplazamiento vertical cuando el dedo empieza sobre ellas, porque reservan el gesto para la selección arrastrando. El prototipo de diseño para pantallas angostas ya está aprobado (variante B: una sala por vez) y conviene resolverlo antes de sumar las pantallas del administrador, que van a reutilizar la misma estructura.

## What Changes

- **Pantalla angosta:** se considera angosta una ventana de menos de 768 px de ancho. En pantallas anchas la interfaz no cambia.
- **Header en pantalla angosta:** se ven la marca, el nombre de la empresa y un botón de cuenta con las iniciales del usuario. Ese botón abre un menú con el nombre del usuario, su empresa y "Cerrar sesión".
- **Barra de secciones inferior:** en pantalla angosta, las secciones del rol pasan a una barra fija al pie de la pantalla. Para el cliente son "Reservar" y "Mis reservas"; para el administrador, "Reservas", "Empresas" y "Métricas".
- **Header y barra fijos:** el header y la barra inferior quedan siempre visibles. Solo se desplaza el contenido de la página entre ambos, y ningún contenido queda oculto detrás de ellos.
- **Página de reserva en pantalla angosta:** el título es más chico, y los campos Fecha e Instalación se apilan y ocupan todo el ancho.
- **Una sala por vez:** en pantalla angosta, la grilla muestra una sola sala a todo el ancho. Arriba de la grilla hay una fila de pestañas (foto, nombre y capacidad) para elegir la sala. El contenido de la grilla no se desplaza horizontalmente; solo la fila de pestañas puede hacerlo, como un menú.
- **Selección táctil:** tocar un bloque libre abre el formulario de reserva con 30 minutos, y el fin se elige en el formulario. La selección arrastrando queda solo para el mouse. Las celdas libres dejan de bloquear el desplazamiento vertical con el dedo.
- **Mis reservas en pantalla angosta:** cada reserva apila sus datos verticalmente y la página no se desborda horizontalmente.
- **E2E:** se agrega una reserva completa en viewport de teléfono con toques, y se verifica que no haya desborde horizontal en `/` ni en `/my-bookings`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `web-session`: se agregan la navegación en pantalla angosta (menú de cuenta y barra inferior) y el header y la barra fijos.
- `web-booking`: se agregan la vista de una sala por vez y la selección táctil en pantalla angosta; la selección arrastrando queda limitada al mouse.
- `web-my-bookings`: se agrega la lista apilada en pantalla angosta, sin desborde horizontal.

## Impact

- **Código:** `apps/web/src/layout` (header, navegación, menú de cuenta), `apps/web/src/booking` (página, grilla), `apps/web/src/my-bookings` (estilos de la lista) y `apps/web/e2e` (proyecto con viewport de teléfono). Sin cambios en la API.
- **Fuera de alcance:** las pantallas del administrador (change 18), que van a heredar el header y la barra, y la selección arrastrando con el dedo.
