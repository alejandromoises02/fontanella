# Spec Delta

## ADDED Requirements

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

Las páginas protegidas SHALL ofrecer el botón "Cerrar sesión", que SHALL ejecutar el cierre de sesión.

#### Scenario: Cerrar sesión desde la navegación

- **WHEN** un usuario con sesión elige "Cerrar sesión" y la API responde `204`
- **THEN** la interfaz muestra el login
