# Spec Delta

## MODIFIED Requirements

### Requirement: Listado de reservas propias

`GET /api/v1/bookings` SHALL devolver solo las reservas (no los bloqueos) de la empresa del usuario de la sesión, ordenadas por inicio según `order` (`asc` por defecto o `desc`), con `{ items, page, pageSize, total }`. SHALL aceptar los filtros opcionales `status` (`confirmed` o `cancelled`), `from` y `to` (fechas `YYYY-MM-DD` locales, inclusive, por fecha de inicio), y `page` (desde 1, por defecto 1) y `pageSize` (1 a 100, por defecto 20).

#### Scenario: Solo reservas de la empresa

- **WHEN** la empresa A tiene dos reservas y la empresa B una
- **THEN** el listado de un usuario de A tiene `total` 2 y no incluye la reserva de B

#### Scenario: Filtro por estado y fechas

- **WHEN** se lista con `status=cancelled&from=2026-12-01&to=2026-12-01`
- **THEN** solo se incluyen las reservas canceladas de A que empiezan el 1 de diciembre

#### Scenario: Paginación

- **WHEN** la empresa tiene 3 reservas y se lista con `page=2&pageSize=2`
- **THEN** la respuesta tiene 1 elemento, `page` 2, `pageSize` 2 y `total` 3

#### Scenario: Orden descendente

- **WHEN** la empresa tiene reservas el 1, el 2 y el 3 de diciembre y se lista con `order=desc`
- **THEN** la respuesta las devuelve del 3 al 1 de diciembre

#### Scenario: Parámetros inválidos

- **WHEN** se lista con `pageSize=101`, con `from` posterior a `to`, con un rango de más de 366 días, con `order=random` o con un parámetro desconocido
- **THEN** la respuesta es `400` con código `VALIDATION_ERROR`
