# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Reservas solo para empresas activas

Commit propuesto: `feat(api): reject bookings of inactive companies`

- [x] 1.1 Escribir los tests de integración de `KyselyBookingRepository.create` (empresa dada de baja → `CompanyInactiveError` sin insertar; una baja que espera a una reserva sin confirmar y otra que se confirma primero), el test de la traducción de `CompanyInactiveError` a `401 COMPANY_INACTIVE`, y registrar el RED
- [x] 1.2 Implementar `CompanyInactiveError`, el insert condicionado con `FOR SHARE` en `create` y su traducción en `toHttpError` (design, decisión 4); verificar que los tests 1.1 y los de `create-booking` y `bookings` siguen en verde (GREEN)
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 2. Repositorio de empresas

Commit propuesto: `feat(api): add company repository`

- [x] 2.1 Escribir los tests de integración de `KyselyCompanyRepository`: `listActive` (excluye bajas, orden por nombre), `create` (crea la empresa y su usuario demo en una transacción, nombre en uso → `CompanyNameTakenError` sin crear usuario, nombre de una empresa dada de baja permitido), `deletionPreview` (solo confirmadas que no empezaron, ordenadas, inexistente o dada de baja → `CompanyNotFoundError`) y `delete` (cancela futuras con motivo y administrador, conserva pasadas y en curso, baja repetida → `CompanyNotFoundError`, reserva creada después de la vista previa incluida, varias reservas simultáneas con la baja → ninguna futura confirmada), y registrar el RED
- [x] 2.2 Implementar el módulo `modules/companies` con `KyselyCompanyRepository` y sus errores (design, decisiones 1 a 3); verificar que los tests 2.1 pasan (GREEN)
- [x] 2.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## 3. Endpoints de empresas

Commit propuesto: `feat(api): add admin company endpoints`

- [x] 3.1 Escribir los tests HTTP de `company-management` (listado sin bajas, cliente `403` en las cuatro rutas, alta con nombre recortado visible en el listado, nombre en uso `409`, nombre de empresa dada de baja `201`, nombre vacío o largo `400`, empresa nueva en `demo-users` que inicia sesión y reserva, vista previa con reservas afectadas, vista previa `404`, baja con reservas futuras visible para el cliente y horario liberado, reserva creada después de la vista previa, efecto sobre la sesión y el login, baja repetida `404`) y la expectativa de las cuatro rutas como `admin` en el test de niveles, y registrar el RED
- [x] 3.2 Implementar `COMPANY_NAME_TAKEN` y `COMPANY_NOT_FOUND`, los schemas de empresas en `packages/shared` y `companies.routes.ts` con su registro en `app.ts` (design, decisión 5); verificar que los tests 3.1 pasan (GREEN)
- [x] 3.3 Verificar con `pnpm dev:api` y `curl` contra la base local: alta de una empresa, su usuario en `demo-users`, una reserva con ese usuario, vista previa con esa reserva, baja con `cancelledBookings` 1, la sesión del usuario recibe `401 COMPANY_INACTIVE`; eliminar la empresa, su usuario y su reserva de prueba al terminar
- [x] 3.4 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/bookings/infrastructure/active-company-booking.test.ts`, `test/bookings/http/booking-errors-http.test.ts` | `promise resolved instead of rejecting`: una empresa dada de baja podía reservar y una reserva esperaba sin efecto a una baja sin confirmar; la baja no esperaba a una reserva sin confirmar (`expected false to be true`); `CompanyInactiveError is not a constructor`. El test de dos reservas de la misma empresa sin esperas pasaba desde el inicio: fija que `FOR SHARE` no serializa reservas entre sí |
| 2.1 | `test/companies/kysely-company-repository.test.ts` (12 tests) | `Cannot find module` para `company-errors.js`: no existía el módulo `companies`. **Test corregido:** la reserva cancelada del fixture de la vista previa no tenía `cancelled_by_user_id` y violaba `bookings_cancellation_check` |
| 3.1 | `test/http/company-management.test.ts` (19 tests), `test/http/access-control.test.ts` | `404`: no existían las rutas `/admin/companies`; el test de niveles no encontraba las cuatro rutas |

## Notas de implementación

- La verificación de empresa activa se hizo con un único `INSERT ... SELECT ... FOR SHARE` y no con una transacción de dos sentencias como decía el design: el repositorio se usa sobre transacciones abiertas en los tests de concurrencia existentes y Kysely no admite transacciones anidadas. Se actualizó el design.
- El caso de la baja confirmada después del hook de acceso no se puede provocar por HTTP sin controlar el orden de las transacciones; se probó en el repositorio con transacciones abiertas y por HTTP solo la traducción del error.
- Los tests de concurrencia del grupo 1 y del repositorio de empresas se repitieron 10 veces seguidas sin fallos.

## Verificación manual (tarea 3.3)

Con `pnpm dev:api` y la base local: el administrador dio de alta `  Nimbus Labs ` (`201`, nombre recortado); `nimbus labs` respondió `409 COMPANY_NAME_TAKEN`; el usuario demo apareció en `demo-users`, inició sesión y reservó Studio el 3/12 (`201`); la vista previa informó esa reserva (`count` 1); la baja respondió `200` con `cancelledBookings` 1; la sesión del usuario recibió `401 COMPANY_INACTIVE` y la empresa dejó de aparecer en el login. Sin errores en el log. La empresa, su usuario y su reserva se eliminaron de la base.

## Workflow follow-up

- Actualizar en `docs/decisions.md` D12 (usuario demo creado con el alta como mock del login simulado, y qué haría falta en producción; reservas en curso conservadas en la baja; reserva condicionada a la empresa activa) y D17 (respuestas de `/admin/companies` y códigos `COMPANY_NAME_TAKEN` y `COMPANY_NOT_FOUND`).
- Actualizar `docs/ai-usage.md` con lo delegado y corregido en este change, incluida la inconsistencia entre D4 y D12 detectada al proponer.
- Archivar el change con `/opsx:archive` tras la revisión del desarrollador.
