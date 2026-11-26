# Spec Delta

## MODIFIED Requirements

### Requirement: Botón de cierre de sesión

Las páginas protegidas SHALL ofrecer el botón "Cerrar sesión", que SHALL ejecutar el cierre de sesión. "Cerrar sesión" SHALL mostrarse siempre en rojo, en el header y en el menú de cuenta, para distinguirlo de la navegación y evitar elegirlo por error.

#### Scenario: Cerrar sesión desde la navegación

- **WHEN** un usuario con sesión elige "Cerrar sesión" y la API responde `204`
- **THEN** la interfaz muestra el login

#### Scenario: Color de cierre de sesión

- **WHEN** un usuario con sesión ve el header en una ventana de 1280 px o abre el menú de cuenta en una de 390 px
- **THEN** "Cerrar sesión" se muestra en rojo
