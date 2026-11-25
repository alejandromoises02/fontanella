# Proposal

## Why

Reservar una sala es la funcionalidad central del sistema y la que tiene el riesgo principal del enunciado: dos empresas reservando la misma sala al mismo tiempo. La base ya impide los solapamientos (change 2) y las reglas de horario ya existen (change 6), pero todavía no hay forma de crear una reserva. Este change las une en un caso de uso y lo expone en la API, con la prueba obligatoria de D2: varias solicitudes simultáneas por el mismo horario y exactamente una exitosa.

## What Changes

- `POST /api/v1/bookings` con `{ roomId, startsAt, endsAt }`: crea una reserva para la empresa del usuario de la sesión y responde `201`.
- La empresa y el usuario creador salen siempre de la sesión, nunca del body (D4); un body con campos extra responde `400`.
- Errores: reglas de horario (D11) → `422` con su código; sala ocupada → `409 ROOM_NOT_AVAILABLE`; sala inexistente → `404 ROOM_NOT_FOUND`.
- Nuevo nivel de acceso `client`: solo los usuarios con rol `client` pueden reservar; el administrador recibe `403 FORBIDDEN` (no tiene empresa).
- Límite de solicitudes propio para la creación de reservas (D17).
- Caso de uso hexagonal (D10): puerto de repositorio, adaptador Kysely que traduce los errores de la base a errores de dominio, y reloj inyectado.

## Capabilities

### New Capabilities

- `booking-creation`: creación de una reserva por un cliente, sus respuestas de éxito y error, y su comportamiento ante solicitudes simultáneas.

### Modified Capabilities

- `access-control`: se agrega el nivel de acceso `client`, que exige sesión y rol `client`.

## Impact

- **Código nuevo:** `modules/bookings/{domain,application,infrastructure,http}`; schemas de reserva y códigos `ROOM_NOT_AVAILABLE` y `ROOM_NOT_FOUND` en `packages/shared`.
- **Código modificado:** control de acceso (nivel `client`), `buildApp` (registro de rutas y reloj).
- **Fuera de alcance:** listar, ver y cancelar reservas (change 9); bloqueos del administrador (change 11); disponibilidad (change 8).
