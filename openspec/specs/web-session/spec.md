# web-session Specification

## Purpose

Permite entrar a la interfaz con un usuario de demostración, mantiene la sesión del usuario mientras usa la aplicación y le permite acceder solo a las rutas de su rol.

## Requirements

### Requirement: Selector de usuarios de demostración

La pantalla de login SHALL listar los usuarios devueltos por `GET /api/v1/auth/demo-users`, separando al administrador de los usuarios de empresas y mostrando el nombre de la empresa de cada uno. Si la lista no se puede obtener, SHALL mostrar un mensaje de error con la opción de reintentar.

#### Scenario: Usuarios disponibles

- **WHEN** un visitante sin sesión abre la pantalla de login
- **THEN** ve al administrador y, por separado, a cada usuario de empresa con el nombre de su empresa

#### Scenario: Error al obtener los usuarios

- **WHEN** `GET /api/v1/auth/demo-users` falla
- **THEN** la pantalla muestra un mensaje de error y un botón para reintentar

### Requirement: Inicio de sesión de demostración

Al elegir un usuario, la interfaz SHALL enviar `POST /api/v1/auth/login` con su `userId` y, si la respuesta es exitosa, SHALL llevarlo a la página de inicio de su rol: `/` para el cliente y `/admin` para el administrador. Si el login falla, SHALL mostrar el mensaje traducido del error y permanecer en el login.

#### Scenario: Login de un cliente

- **WHEN** se elige un usuario de empresa y el login responde `200`
- **THEN** la interfaz muestra la página de inicio del cliente

#### Scenario: Login del administrador

- **WHEN** se elige al administrador y el login responde `200`
- **THEN** la interfaz muestra la página de inicio del administrador

#### Scenario: Empresa dada de baja

- **WHEN** se elige un usuario y el login responde `401` con código `COMPANY_INACTIVE`
- **THEN** la interfaz muestra el mensaje traducido de ese código y permanece en el login

### Requirement: Sesión restaurada al cargar

Al cargar la aplicación, la interfaz SHALL consultar `GET /api/v1/auth/me` y SHALL usar el usuario devuelto como sesión actual. Mientras la consulta está en curso SHALL NOT mostrar contenido protegido ni el login.

#### Scenario: Recarga con sesión válida

- **WHEN** un usuario con sesión recarga una página protegida y `/auth/me` responde `200`
- **THEN** la interfaz muestra esa página sin pasar por el login

#### Scenario: Consulta en curso

- **WHEN** `/auth/me` todavía no respondió
- **THEN** la interfaz muestra un indicador de carga y no muestra la página protegida

### Requirement: Rutas protegidas

Sin sesión válida, el acceso a cualquier ruta distinta del login SHALL redirigir al login. Con sesión válida, el acceso al login SHALL redirigir a la página de inicio del rol.

#### Scenario: Acceso sin sesión

- **WHEN** un visitante sin sesión abre `/my-bookings` y `/auth/me` responde `401`
- **THEN** la interfaz muestra el login

#### Scenario: Login con sesión activa

- **WHEN** un usuario con sesión abre `/login`
- **THEN** la interfaz muestra la página de inicio de su rol

### Requirement: Rutas por rol

Las rutas bajo `/admin` SHALL estar disponibles solo para el administrador y las demás rutas protegidas solo para el cliente. El acceso a una ruta del otro rol SHALL redirigir a la página de inicio propia. Una ruta inexistente SHALL mostrar una página de no encontrado con un enlace a la página de inicio.

#### Scenario: Cliente en una ruta de administración

- **WHEN** un cliente abre `/admin/companies`
- **THEN** la interfaz muestra la página de inicio del cliente

#### Scenario: Administrador en una ruta de cliente

- **WHEN** el administrador abre `/my-bookings`
- **THEN** la interfaz muestra la página de inicio del administrador

#### Scenario: Ruta inexistente

- **WHEN** un usuario con sesión abre `/does-not-exist`
- **THEN** la interfaz muestra la página de no encontrado con un enlace a su página de inicio

### Requirement: Sesión vencida durante el uso

Si cualquier solicitud a la API responde `401` con una sesión activa en la interfaz, la interfaz SHALL descartar la sesión local, SHALL redirigir al login y SHALL mostrar el mensaje traducido del código recibido.

#### Scenario: Token vencido

- **WHEN** un usuario con sesión hace una solicitud y la API responde `401` con código `UNAUTHENTICATED`
- **THEN** la interfaz muestra el login con el mensaje de sesión vencida

#### Scenario: Empresa dada de baja durante el uso

- **WHEN** un cliente con sesión hace una solicitud y la API responde `401` con código `COMPANY_INACTIVE`
- **THEN** la interfaz muestra el login con el mensaje traducido de ese código

### Requirement: Cierre de sesión

El cierre de sesión SHALL enviar `POST /api/v1/auth/logout`, descartar la sesión local y los datos en caché de la API, y llevar al login. Si la solicitud falla, la sesión local SHALL descartarse igual.

#### Scenario: Logout

- **WHEN** un usuario con sesión cierra la sesión y la API responde `204`
- **THEN** la interfaz muestra el login
- **AND** volver a una ruta protegida redirige al login

#### Scenario: Logout con error de red

- **WHEN** un usuario con sesión cierra la sesión y la solicitud falla
- **THEN** la interfaz igualmente muestra el login

### Requirement: Navegación por rol

Las páginas protegidas SHALL mostrar el nombre del usuario, el de su empresa cuando la tiene y una navegación con las secciones de su rol. El cliente SHALL ver "Reservar" (`/`) y "Mis reservas" (`/my-bookings`). El administrador SHALL ver "Reservas" (`/admin`), "Empresas" (`/admin/companies`) y "Métricas" (`/admin/metrics`). La sección actual SHALL quedar marcada.

#### Scenario: Navegación del cliente

- **WHEN** un cliente está en `/my-bookings`
- **THEN** ve su nombre, el de su empresa y las secciones "Reservar" y "Mis reservas", con "Mis reservas" marcada
- **AND** no ve las secciones del administrador

#### Scenario: Navegación del administrador

- **WHEN** el administrador está en `/admin/metrics`
- **THEN** ve las secciones "Reservas", "Empresas" y "Métricas", con "Métricas" marcada

### Requirement: Botón de cierre de sesión

Las páginas protegidas SHALL ofrecer el botón "Cerrar sesión", que SHALL ejecutar el cierre de sesión. "Cerrar sesión" SHALL mostrarse siempre en rojo, en el header y en el menú de cuenta, para distinguirlo de la navegación y evitar elegirlo por error.

#### Scenario: Cerrar sesión desde la navegación

- **WHEN** un usuario con sesión elige "Cerrar sesión" y la API responde `204`
- **THEN** la interfaz muestra el login

#### Scenario: Color de cierre de sesión

- **WHEN** un usuario con sesión ve el header en una ventana de 1280 px o abre el menú de cuenta en una de 390 px
- **THEN** "Cerrar sesión" se muestra en rojo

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
