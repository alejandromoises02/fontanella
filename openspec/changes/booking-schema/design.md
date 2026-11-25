# Design

## Context

El change 1 dejó `apps/api` con el runner de migraciones SQL, la interfaz `Database` escrita a mano, el harness de Testcontainers (PostgreSQL 18, truncado de tablas antes de cada test) y los fixtures `insertFacility`, `insertRoom`, `insertCompany` e `insertUser`. Los tests verifican cada regla por el código de error de Postgres y el nombre del constraint. El modelo de `bookings` y sus constraints ya están definidos en D2, D11 y D16; este documento resuelve cómo se materializan los puntos que D16 dejó como nota de implementación.

## Goals / Non-Goals

**Goals:**

- Que la ausencia de solapamientos y el tiempo de preparación se cumplan aunque el registro no lo inserte la API (seed histórico del change 13, scripts, consultas manuales).
- Nombres de constraints estables, porque la API los traduce a códigos de error en el change 7.

**Non-Goals:**

- Reglas de horario de D11 (bloques de 30 minutos, horario de atención, duración, anticipación): son reglas de dominio (change 6).
- Recalcular reservas existentes si cambia el tiempo de preparación de una sala.
- Test de N inserciones concurrentes: lo exige D2 y se escribe en el change 7, sobre el caso de uso real.

## Decisions

### 1. `blocked_until` calculado por un trigger `BEFORE INSERT`

Una función `plpgsql` asigna `new.blocked_until := new.ends_at + buffer_minutes` leyendo la sala de `new.room_id`, en cada `INSERT` y en cada `UPDATE` de `room_id` o `ends_at`. El valor provisto por quien inserta se ignora.

- **Por qué:** D16 indica calcularlo "en el mismo `INSERT`" con una subconsulta. Eso deja la regla en manos de cada consulta que inserte: el seed histórico o un `INSERT` manual podrían omitirla y bloquear la sala sin margen. Con el trigger, la garantía vive en la base, igual que el exclusion constraint. Ambas variantes son atómicas.
- **No es columna generada:** sumar un `interval` a un `timestamptz` es `STABLE`, no `IMMUTABLE`, y además requiere leer otra tabla, algo que las columnas generadas no permiten.
- **Sala inexistente:** si la sala no existe, el trigger asigna `ends_at`, para que el error sea la violación de la FK (`bookings_room_id_fkey`) y no un `NOT NULL` engañoso sobre `blocked_until`.
- **Alternativa descartada:** subconsulta en el `INSERT` del repositorio (D16). Correcta, pero no protege los otros caminos de inserción.
- **Impacto en D16:** se actualiza la nota de implementación de `blocked_until` en `docs/decisions.md`.

### 2. Rangos como columnas generadas `STORED`

`period` y `blocked_period` son `generated always as (tstzrange(starts_at, ends_at, '[)')) stored` y `tstzrange(starts_at, blocked_until, '[)')`. El constructor de rango es inmutable, por lo que Postgres lo acepta. `STORED` es necesario porque el exclusion constraint indexa la columna. Insertar un valor en ellas falla con `428C9` (spec: "Período no editable directamente").

### 3. Dos migraciones: `0002_bookings.sql` y `0003_bookings_no_overlap.sql`

- `0002`: tabla, FKs, checks, columnas generadas, trigger de `blocked_until` e índices de listado y métricas.
- `0003`: `create extension if not exists btree_gist` y el exclusion constraint `bookings_no_overlap`.
- **Por qué:** cada grupo de tareas es un commit, y una migración ya aplicada en la base local no se vuelve a ejecutar si se edita. Separarlas mantiene cada commit con migraciones solo hacia adelante.

### 4. Nombres de constraints

| Constraint | Regla |
|---|---|
| `bookings_room_id_fkey`, `bookings_company_id_fkey`, `bookings_created_by_user_id_fkey`, `bookings_cancelled_by_user_id_fkey` | Referencias |
| `bookings_type_check` | `type in ('booking', 'block')` |
| `bookings_block_type_check` | `block_type in ('internal_meeting', 'maintenance', 'repair', 'other')` |
| `bookings_type_company_check` | Coherencia reserva/bloqueo (D16) |
| `bookings_status_check` | `status in ('confirmed', 'cancelled')` |
| `bookings_cancellation_check` | Cancelado si y solo si `cancelled_at` y `cancelled_by_user_id` (D16) |
| `bookings_period_check` | `ends_at > starts_at` |
| `bookings_blocked_until_check` | `blocked_until >= ends_at` |
| `bookings_no_overlap` | Exclusión GiST (D2), código `23P01` |

Se agrega `exclusion: '23P01'` a `PG_ERROR` en los fixtures de test.

### 5. Índices

Según D16: el GiST del exclusion constraint (también sirve a la ocupación por sala), `bookings_company_id_starts_at_idx` y `bookings_metrics_starts_at_idx` parcial `where status = 'confirmed' and type = 'booking'`. Se agregan índices sobre `created_by_user_id` y `cancelled_by_user_id` solo si una consulta los necesita en changes posteriores; hoy no hay ninguna.

### 6. Tipos en `schema.ts`

`BookingsTable` usa uniones literales (`BOOKING_TYPES`, `BLOCK_TYPES`, `BOOKING_STATUSES`), `Generated<Date>` para `blocked_until` (lo asigna el trigger), `Generated<'confirmed' | 'cancelled'>` para `status` y `GeneratedAlways<string>` para `period` y `blocked_period`, de modo que Kysely no permita insertarlos. `pg` devuelve los rangos como texto (`["2026-12-01 10:00:00+00","2026-12-01 11:00:00+00")`); los tests comparan sus límites con `lower()` y `upper()` en SQL en lugar de parsear el texto.

### 7. Fixtures

`insertBooking(db, values)` crea un registro `booking` con fechas por defecto y exige `room_id`, `company_id` y `created_by_user_id`; los bloqueos se insertan pasando `type: 'block'`, `company_id: null` y `block_type`. Las fechas de los tests son absolutas en UTC (por ejemplo, `2026-12-01T10:00:00Z`): la base no valida pasado ni horario, eso es dominio.

## Risks / Trade-offs

- [El trigger no recalcula si cambia `buffer_minutes` de la sala] → No hay interfaz para editarlo (D11); si se agrega, la edición deberá decidir qué pasa con las reservas futuras.
- [Lógica en un trigger, menos visible que en el repositorio] → Está cubierta por tests de integración y documentada en D16.
- [`btree_gist` requiere permiso para crear extensiones] → Es una extensión confiable desde PostgreSQL 13 y el usuario de Docker Compose y de Testcontainers es superusuario.

## Migration Plan

1. `pnpm db:migrate` aplica `0002` y `0003` sobre la base local, que no tiene reservas.
2. Sin datos previos que migrar. Sin `down`, como en el change 1.
