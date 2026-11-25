# Design

## Context

`companies` ya tiene `deleted_at` y el índice único `companies_active_name_key` sobre `lower(name)` para las empresas activas. El hook de acceso (`resolveActiveUser`) ya rechaza sesiones de empresas dadas de baja con `401 COMPANY_INACTIVE`, y `findDemoUsers` ya las excluye del login. Las reservas se crean con un `INSERT` simple en `KyselyBookingRepository.create`, que no mira el estado de la empresa: entre el hook y el insert hay una ventana en la que una baja puede confirmarse.

## Goals / Non-Goals

**Goals:**
- Baja atómica: ninguna reserva futura confirmada sobrevive a la baja, ni las creadas tras la vista previa ni las que compiten con ella.
- Alta usable de inmediato desde el selector de login, sin cambiar el contrato `{ name }` de D17.

**Non-Goals:**
- Capa hexagonal para empresas: son altas, lecturas y una transacción sin reglas de dominio propias (D10).
- Gestión de usuarios, edición o reactivación de empresas.

## Decisions

### 1. Módulo `companies` con repositorio y rutas, sin casos de uso

`modules/companies/` contiene `kysely-company-repository.ts` (listado, alta, vista previa y baja) y `companies.routes.ts` registrado bajo `/api/v1/admin` con `config.access = 'admin'`. Sigue el estilo de `rooms`: no hay reglas de negocio que justifiquen un dominio aislado; la única regla, el nombre recortado de 1 a 100 caracteres, la valida el schema de Zod. Los errores `CompanyNotFoundError` y `CompanyNameTakenError` viven en el módulo y se traducen a HTTP en las rutas.

**Alternativa descartada:** puertos y casos de uso como en `bookings`. Agregaría tres archivos por operación sin lógica que probar en aislamiento.

### 2. Usuario demo creado en la transacción del alta

El alta inserta la empresa y, en la misma transacción, un usuario `client` con el nombre de la empresa y el email `demo+<companyId>@fontanella.local`. El email usa el `id` y no el nombre para no chocar con el índice único de emails cuando se da de alta otra empresa con el nombre de una dada de baja. El nombre repetido se detecta por la violación de `companies_active_name_key` (`23505`) y se traduce a `CompanyNameTakenError`, sin consulta previa, para que dos altas simultáneas con el mismo nombre no pasen ambas.

**Supuesto documentado (mock):** este usuario existe solo porque el login es simulado (D4). Con un proveedor de identidad real, el alta de empresa no crearía usuarios: se invitaría a los usuarios de la empresa por separado.

**Alternativas descartadas:** pedir `{ name, userName, userEmail }` cambia el contrato de D17 y el formulario de D12; no crear usuarios deja la empresa sin forma de iniciar sesión, en contra de D12.

### 3. Baja en una transacción que bloquea la fila de la empresa

```
BEGIN
  UPDATE companies SET deleted_at = now
   WHERE id = :id AND deleted_at IS NULL RETURNING id, name, deleted_at   -- 0 filas -> COMPANY_NOT_FOUND
  UPDATE bookings SET status = 'cancelled', cancelled_at = now,
         cancelled_by_user_id = :admin, cancellation_reason = 'Baja del cliente'
   WHERE company_id = :id AND status = 'confirmed' AND starts_at > now
COMMIT
```

El primer `UPDATE` toma el lock de la fila de la empresa. En `READ COMMITTED` cada sentencia toma un snapshot nuevo, así que el segundo `UPDATE` ve toda reserva confirmada antes de que la baja obtuviera el lock, incluidas las creadas después de la vista previa. `now` viene del reloj inyectado, como en las demás operaciones. Las reservas en curso (`starts_at <= now`) se conservan, igual que la definición de "iniciada" de la cancelación del cliente.

### 4. Reserva condicionada a la empresa activa

`KyselyBookingRepository.create` pasa a ser una única sentencia `INSERT INTO bookings (...) SELECT ... FROM companies WHERE id = :companyId AND deleted_at IS NULL FOR SHARE`. Si no inserta ninguna fila, la empresa no está activa. Es una sola sentencia y no una transacción porque el repositorio también se usa sobre una transacción abierta (los tests de concurrencia lo hacen) y Kysely no admite transacciones anidadas. `FOR SHARE` choca con el lock de la baja:

```
reserva primero:  FOR SHARE ok -> INSERT -> COMMIT
                  baja espera el lock -> su UPDATE de bookings ve la reserva -> la cancela
baja primero:     UPDATE companies (lock) -> COMMIT
                  FOR SHARE espera -> reevalúa deleted_at IS NULL -> 0 filas -> CompanyInactiveError
```

`CompanyInactiveError` es un error de dominio de `bookings` que `toHttpError` traduce a `401 COMPANY_INACTIVE`, el mismo código que da el hook de acceso.

**Alternativa descartada:** confiar solo en el hook de acceso. Deja la ventana entre el hook y el insert, que el test de concurrencia de D12 haría visible.

### 5. Contrato HTTP

| Ruta | Respuesta |
|---|---|
| `GET /admin/companies` | `200` `{ items: [{ id, name, createdAt }] }` |
| `POST /admin/companies` | `201` `{ id, name, createdAt }`; `400`, `409 COMPANY_NAME_TAKEN` |
| `GET /admin/companies/:id/deletion-preview` | `200` `{ company: { id, name }, count, bookings: [{ id, room: { id, name }, startsAt, endsAt }] }`; `404 COMPANY_NOT_FOUND` |
| `DELETE /admin/companies/:id` | `200` `{ id, name, deletedAt, cancelledBookings }`; `404 COMPANY_NOT_FOUND` |

El listado no se pagina: las empresas activas son decenas y el selector del formulario necesita todas.

## Risks / Trade-offs

- [La transacción en `create` agrega una consulta por reserva] → es una lectura por clave primaria; el test de 10 reservas simultáneas sigue cubriendo la garantía del constraint.
- [`FOR SHARE` serializa reservas de una misma empresa con su baja] → solo bloquea contra la baja, no entre reservas, porque `FOR SHARE` no choca consigo mismo.
- [El usuario demo queda con un email ficticio] → es parte del supuesto de D4 y se documenta en `docs/decisions.md`.
