# Spec Delta

## ADDED Requirements

### Requirement: Menú de cuenta en pantalla angosta

En una ventana de menos de 768 px de ancho, el header de las páginas protegidas SHALL mostrar la marca, el nombre de la empresa del usuario cuando la tiene y un botón "Cuenta" con las iniciales del usuario. Ese botón SHALL abrir un menú con el nombre del usuario, el de su empresa y "Cerrar sesión", que SHALL ejecutar el cierre de sesión. En una ventana de 768 px o más, el header SHALL NOT cambiar.

#### Scenario: Abrir el menú de cuenta

- **WHEN** un cliente de "Atlas Consulting" con una ventana de 390 px elige el botón "Cuenta"
- **THEN** ve un menú con su nombre, "Atlas Consulting" y "Cerrar sesión"

#### Scenario: Cerrar sesión desde el menú de cuenta

- **WHEN** el cliente elige "Cerrar sesión" en el menú de cuenta y la API responde `204`
- **THEN** la interfaz muestra el login

### Requirement: Barra de secciones inferior

En una ventana de menos de 768 px de ancho, las secciones del rol SHALL mostrarse en una barra al pie de la pantalla, en una sola línea cada una y con la sección actual marcada. En una ventana de 768 px o más, las secciones SHALL seguir en el header.

#### Scenario: Barra del cliente

- **WHEN** un cliente con una ventana de 390 px está en `/my-bookings`
- **THEN** la barra inferior muestra "Reservar" y "Mis reservas", con "Mis reservas" marcada

#### Scenario: Pantalla ancha

- **WHEN** un cliente con una ventana de 1280 px está en `/`
- **THEN** las secciones se muestran en el header y no hay barra inferior

### Requirement: Header y barra fijos

El header y, en pantalla angosta, la barra inferior SHALL quedar fijos y visibles mientras se desplaza la página. Solo el contenido de la página SHALL desplazarse, y ningún contenido SHALL quedar oculto detrás del header o de la barra al llegar al principio o al final.

#### Scenario: Desplazar hasta el final

- **WHEN** un cliente con una ventana de 390 px desplaza `/` hasta el final
- **THEN** el header y la barra inferior siguen visibles
- **AND** el último bloque de la grilla (19:30) se ve completo por encima de la barra
