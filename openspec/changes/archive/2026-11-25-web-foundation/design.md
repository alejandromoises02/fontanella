# Design

## Context

- El monorepo tiene `apps/api` (Fastify, prefijo `/api/v1`) y `packages/shared` (schemas Zod 4 y `ERROR_CODES`, exportados desde `src/index.ts` sin compilar). Todavía no existe `apps/web`.
- La sesión es una cookie `httpOnly`, `Secure`, `SameSite=Strict` (spec `session`). La API no tiene CORS configurado.
- El stack del frontend está decidido en D13 (Vite, React Router, TanStack Query, Mantine) y el testing en D14 (Vitest y React Testing Library). Los mensajes de error de la interfaz están en D11.
- El linter, Prettier y el typecheck se ejecutan desde la raíz; `tsconfig.base.json` es estricto y apunta a Node.

## Goals / Non-Goals

**Goals:**

- Que los changes 16 a 19 solo agreguen páginas y consultas, sin tocar el cliente, la sesión ni las rutas.
- Que agregar un código de error en `packages/shared` sin traducirlo rompa el typecheck.

**Non-Goals:**

- Tema, colores, tipografía, estilos propios o composición visual: se usa el tema por defecto de Mantine. La dirección visual se decide después de revisar ejemplos con el desarrollador.
- Layouts y navegación por rol, incluido el botón "Cerrar sesión": se construyen en el primer change de interfaz posterior a esa decisión.
- Build de producción servido por Nginx (change 20).

## Decisions

### 1. Proxy de Vite hacia la API

En desarrollo, Vite redirige `/api` a `http://127.0.0.1:3000`. El navegador ve un único origen, la cookie `SameSite=Strict` viaja sin cambios y la API no necesita CORS. Los navegadores aceptan cookies `Secure` en `http://localhost`. En el change 20, Nginx cumple el mismo rol.

- *Alternativa:* habilitar CORS con credenciales en la API. Se descarta: agrega superficie de seguridad y obliga a relajar `SameSite` en desarrollo.

### 2. Cliente de la API tipado por schema

Una función `apiRequest` recibe el método, la ruta relativa a `/api/v1`, el body opcional y el schema Zod de la respuesta. Envía `credentials: 'same-origin'`, valida la respuesta con el schema y, ante un error, lanza:

- `ApiError` con `status`, `code` y `requestId` cuando el cuerpo cumple `errorResponseSchema`;
- `ApiError` con código `null` cuando no lo cumple (por ejemplo, un `502` HTML);
- `NetworkError` cuando `fetch` falla.

Las respuestas `204` no se parsean.

- *Alternativa:* un cliente generado desde el OpenAPI. Se descarta: los schemas ya están compartidos y un generador agrega una herramienta más al build.

### 3. Mensajes de error como mapa tipado

`errorMessages: Record<ErrorCode, string>` vive en `apps/web/src/errors`. Al usar `Record` sobre el tipo de `packages/shared`, un código nuevo sin mensaje no compila. `getErrorMessage(error)` resuelve `ApiError` con código, código desconocido o `null` (mensaje genérico) y `NetworkError` (mensaje de conexión). `notifyError(error)` lo muestra con `@mantine/notifications`, con el `requestId` como referencia.

Los textos que D11 no define (por ejemplo `UNAUTHENTICATED`: "Su sesión venció. Inicie sesión de nuevo.") se redactan en español neutro siguiendo el mismo criterio: qué pasó y qué hacer.

### 4. Sesión como consulta de TanStack Query

La sesión es la consulta `['session']` sobre `GET /auth/me`. Un `401` en esa consulta no es un error: devuelve `null` (sin sesión). No se guarda la sesión en un store propio ni en `localStorage`; la fuente de verdad es la cookie y la API.

- Login: mutación sobre `POST /auth/login` que escribe el usuario devuelto en `['session']` y navega a la página de inicio del rol.
- Logout: `useLogout`, una mutación sobre `POST /auth/logout` que, con éxito o error, ejecuta `endSession` (elimina las consultas distintas de `['session']` y deja la sesión en `null`). La guarda redirige al login. El botón que la usa llega con la navegación.
- `401` en cualquier otra solicitud: `QueryCache` y `MutationCache` tienen un `onError` global que, ante `ApiError` con status `401`, limpia la caché, deja `['session']` en `null` y guarda el código para que el login muestre su mensaje.
- Reintentos: no se reintentan los `4xx`; los demás errores se reintentan una vez.

- *Alternativa:* un contexto de React con el usuario. Se descarta: duplica el estado que TanStack Query ya cachea y obliga a sincronizarlo a mano tras el `401`.

### 5. Rutas con guardas por componente

`createBrowserRouter` con este árbol:

```
<RedirectIfSession>
  /login               LoginPage
<RequireSession>
  <RequireRole client>
    /                  PlaceholderPage "Reservar"
    /my-bookings       PlaceholderPage "Mis reservas"
  <RequireRole admin>
    /admin             PlaceholderPage "Reservas"
    /admin/companies   PlaceholderPage "Empresas"
    /admin/metrics     PlaceholderPage "Métricas"
*                      NotFoundPage
```

`RedirectIfSession` lleva a la página de inicio del rol si ya hay sesión. `RequireSession` muestra un `Loader` mientras `['session']` está pendiente y redirige a `/login` si es `null`. `RequireRole` redirige a la página de inicio del rol del usuario (`homePathFor(role)`). Los layouts por rol se insertarán como elemento de cada `RequireRole` cuando exista el diseño, sin cambiar el árbol. Las páginas provisionales muestran solo el título de la sección; los changes 16 a 19 las reemplazan.

### 6. Organización de `apps/web/src`

Por feature, como el backend (D10), sin capas hexagonales porque no hay dominio en el frontend:

```
api/       apiRequest, ApiError, NetworkError, queryClient
errors/    errorMessages, getErrorMessage, notifyError
session/   useSession, useLogin, useLogout, RequireSession, RequireRole, homePathFor
login/     LoginPage
pages/     páginas provisionales y NotFoundPage
app/       router y providers
```

### 7. Tests con MSW

Los tests de componentes usan Vitest con jsdom, React Testing Library y MSW para simular la API a nivel de red. Así se prueba el cliente real (`fetch`, parseo y errores) y no un mock de la función. Un helper `renderApp(path)` monta los providers y el router en memoria sobre una ruta inicial.

- *Alternativa:* mockear `apiRequest` con `vi.fn()`. Se descarta: deja sin probar el parseo de errores, que es parte de los specs.

### 8. Configuración de herramientas

- `apps/web/tsconfig.json` extiende la base con `lib: ["ES2023", "DOM", "DOM.Iterable"]`, `moduleResolution: "Bundler"` y `jsx: "react-jsx"`.
- `eslint.config.js` agrega, para `apps/web/**`, globals de navegador y `eslint-plugin-react-hooks`.
- Scripts en la raíz: `dev:web` y `build:web`; `pnpm test` y `pnpm typecheck` ya recorren todos los paquetes.

## Risks / Trade-offs

- [Logout con error de red deja la cookie viva en el navegador] → La sesión local se descarta igual; al recargar, `/auth/me` la restauraría. Es aceptable para un login de demostración y el token vence a las 8 horas.
- [El `401` del login con `userId` inexistente usa el mismo mensaje que la sesión vencida] → El selector solo ofrece usuarios existentes; el caso solo ocurre si un usuario se borró entre la carga y el clic.
- [Versiones nuevas de Mantine, React Router o Vite con cambios de API] → Consultar la documentación actual (Context7) antes de usarlas, en especial para la configuración de providers y del router.
