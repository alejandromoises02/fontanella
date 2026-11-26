# Proposal

## Why

La API de administración ya permite listar todas las reservas y bloqueos, cancelar con motivo, bloquear salas y dar de alta o de baja empresas (changes 10 a 12), pero el administrador no tiene interfaz: las secciones "Reservas" y "Empresas" son marcadores de posición. Sin estas pantallas, los requisitos de gestión del enunciado solo se pueden demostrar desde Swagger. El prototipo de diseño de las pantallas de administración ya está aprobado.

## What Changes

- **Reservas (`/admin`):** listado paginado de reservas y bloqueos de todas las empresas, desde hoy y ordenado por inicio. Filtros por desde, hasta, instalación, sala (habilitado solo con una instalación elegida y con las salas de esa instalación), empresa, estado y tipo. Cada registro muestra fecha y horario, sala e instalación, empresa o tipo de bloqueo, quién lo creó y el estado; los cancelados muestran quién canceló o el motivo.
- **Cancelar con motivo:** cada registro confirmado que todavía no empezó ofrece "Cancelar", que abre un formulario con el resumen y el motivo obligatorio (hasta 500 caracteres).
- **Bloquear sala:** el botón "Bloquear sala" abre un formulario con sala (agrupada por instalación), fecha, inicio y fin en bloques de 30 minutos, tipo y notas opcionales.
- **Empresas (`/admin/companies`):** listado de empresas activas con su fecha de alta, alta en línea por nombre, y "Dar de baja" con la vista previa de las reservas futuras que se cancelarán antes de confirmar.
- **Pantalla angosta:** sin tabla ni desplazamiento horizontal; los registros se apilan y los filtros se abren en un panel con "Filtros".
- **Cancelación solo antes del inicio:** una reserva o un bloqueo que ya empezó se considera cumplido y no se puede cancelar, igual que en la cancelación del cliente (D17) y en la baja de empresas, que conserva las reservas en curso. La API del administrador pasa a responder `422 BOOKING_ALREADY_STARTED` en ese caso (antes lo permitía).
- **"Cerrar sesión" en rojo:** el botón del header se muestra siempre en rojo, para evitar cerrar sesión por error (en pantalla angosta ya lo estaba dentro del menú de cuenta).
- **E2E:** el administrador cancela una reserva con un motivo y el cliente la ve cancelada por la administración con ese motivo.

## Capabilities

### New Capabilities

- `web-admin-bookings`: listado global con filtros, cancelación con motivo y bloqueos de sala en la interfaz del administrador.
- `web-companies`: listado, alta y baja de empresas con vista previa en la interfaz del administrador.

### Modified Capabilities

- `web-session`: el botón "Cerrar sesión" se muestra en rojo.
- `admin-bookings`: la cancelación por el administrador rechaza las reservas y los bloqueos que ya empezaron.

## Impact

- **Código:** `apps/web/src/admin` (páginas, formularios y hooks nuevos), `apps/web/src/app/routes.tsx` (reemplaza los marcadores de posición de "Reservas" y "Empresas"), `apps/web/src/layout/protected-layout.tsx` (color de "Cerrar sesión"), un E2E nuevo y la cancelación del administrador en `apps/api/src/modules/bookings` (caso de uso y repositorio). Sin cambios en `packages/shared`: `BOOKING_ALREADY_STARTED` ya existe.
- **Fuera de alcance:** las métricas (change 19), editar empresas o bloqueos existentes, y filtros por texto libre.
