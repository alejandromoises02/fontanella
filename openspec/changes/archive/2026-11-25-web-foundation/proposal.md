# Proposal

## Why

El backend está completo (changes 0 a 14), pero no existe una interfaz para usarlo. Las pantallas de los changes 16 a 19 necesitan una base común: el cliente de la API, la sesión, la traducción de errores y la protección de rutas por rol. Si esa base no está resuelta y probada primero, cada pantalla la resolvería por su cuenta.

## What Changes

- Nueva aplicación `apps/web` (Vite, React y TypeScript) dentro del monorepo, que consume los schemas y códigos de error de `packages/shared` (D9, D13).
- Cliente de la API que envía la cookie de sesión, valida las respuestas con los schemas compartidos e interpreta el formato de error de D17.
- Traducción de los códigos de error a mensajes en español para la interfaz (D11), con un mensaje genérico para los códigos sin traducción, y notificación de los errores de negocio.
- Pantalla de login de demostración: lista los usuarios de `GET /auth/demo-users` agrupados en administrador y empresas, e inicia la sesión con `POST /auth/login`.
- Sesión en la interfaz: al cargar se consulta `GET /auth/me`; sin sesión válida se redirige al login, y una respuesta `401` en cualquier solicitud posterior cierra la sesión local y vuelve al login.
- Rutas protegidas por rol: el cliente usa las rutas de cliente y el administrador las de `/admin`; acceder a las del otro rol redirige a la página de inicio propia.
- Páginas provisionales para las secciones de los changes 16 a 19, que solo muestran su título.
- Cierre de sesión como acción reutilizable (`POST /auth/logout`, descarta la sesión local y la caché aun si falla la red), sin interfaz.
- **Diseño visual diferido:** este change no define tema, paleta, tipografía ni composición visual. Usa el tema por defecto de Mantine y solo la estructura necesaria. La dirección visual se decidirá después de revisar ejemplos y plantillas con el desarrollador.
- **Diferido:** la estructura por rol, la navegación y el botón "Cerrar sesión" pasan al primer change de interfaz posterior a la decisión del diseño, para no construir interfaz que haya que rehacer.

## Capabilities

### New Capabilities

- `web-session`: inicio de sesión de demostración, sesión del usuario en la interfaz, protección de rutas por rol y cierre de sesión.
- `web-error-messages`: traducción de los códigos de error de la API a mensajes comprensibles en la interfaz.

### Modified Capabilities

Ninguna.

## Impact

- **Código nuevo:** `apps/web` (configuración de Vite con proxy de `/api` hacia la API local, cliente de la API, sesión, rutas, login, mensajes de error y tests).
- **Dependencias nuevas:** React, Vite, Mantine (`core`, `notifications`), React Router, TanStack Query, React Testing Library y jsdom.
- **Herramientas:** el linter, el formato, el typecheck y los tests del monorepo incluyen `apps/web`; scripts `dev:web` y `build:web` en la raíz. Sin cambios en la API ni en el esquema.
- **Fuera de alcance:** tema y diseño visual definitivos, estructura por rol, navegación y botón de cierre de sesión, pantallas de reserva, mis reservas, administración y métricas (changes 16 a 19), formularios con React Hook Form, Docker del frontend y E2E (change 20).
