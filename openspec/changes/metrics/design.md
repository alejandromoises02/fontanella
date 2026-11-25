# Design

## Context

Las reservas guardan `period` (`[inicio, fin)`, sin el tiempo de preparación) y hay un índice parcial sobre `starts_at` para reservas confirmadas de tipo `booking`. Toda reserva y bloqueo cae dentro de un mismo día hábil, entre las 08:00 y las 20:00, en bloques de 30 minutos (D11, change 11). `domain/local-time.ts` resuelve fechas locales de Argentina con `Intl`. D10 define `metrics` como un módulo de consultas y rutas, sin puertos.

## Goals / Non-Goals

**Goals:**
- Agregaciones en SQL (D6), con la lógica que no es de datos (calendario y reglas de segmentos) en funciones puras con tests unitarios.
- Un único criterio de período y de redondeo para las cuatro rutas.

**Non-Goals:**
- Caché o vistas materializadas: con el volumen de la demo (unas 1.000 filas cada 12 semanas) la consulta directa alcanza.
- Feriados y horarios distintos por instalación.

## Decisions

### 1. Estructura del módulo

```
modules/metrics/
  metrics-period.ts        -> período local a instantes, días hábiles, período anterior
  segments.ts              -> clasificación de empresas y sugerencia cruzada (puro)
  metrics.queries.ts       -> consultas Kysely/SQL
  metrics.routes.ts        -> 4 rutas /admin/metrics
```

### 2. Período y días hábiles

`from` y `to` se convierten con `localTimeToInstant(from, 0)` y `localTimeToInstant(to + 1 día, 0)`, y una reserva entra si su `starts_at` cae en `[desde, hasta)`. Como ninguna reserva cruza de día, no hace falta recortar rangos. Los días hábiles y la cantidad de cada día de la semana del período se cuentan en TypeScript (`countWeekdays`), no en SQL, porque dependen de la zona horaria y son triviales de probar. El período anterior tiene la misma cantidad de días y termina el día previo a `from`.

### 3. Ocupación

Una consulta agrupada por sala suma, con `FILTER`, las horas confirmadas de `type = 'booking'` y las de `type = 'block'` del período. En TypeScript: `availableHours = díasHábiles * 12 * salas - blockedHours` y `occupancyRate = bookedHours / availableHours` (0 si no hay disponibles). Con `groupBy=facility` se suman las filas de sus salas antes de calcular la tasa, para no promediar tasas. Las salas sin reservas aparecen igual (`LEFT JOIN` desde `rooms`).

### 4. Heatmap en SQL

Cada registro confirmado del período se expande en sus franjas de 30 minutos:

```sql
select extract(isodow from slot at time zone 'America/Argentina/Buenos_Aires') as weekday,
       to_char(slot at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') as start_time,
       count(*) filter (where b.type = 'booking') as booked,
       count(*) filter (where b.type = 'block')   as blocked
from bookings b
cross join lateral generate_series(b.starts_at, b.ends_at - interval '30 minutes', interval '30 minutes') as slot
where ...
group by 1, 2
```

En TypeScript se arma la grilla completa de 120 celdas: `disponibles = cantidadDeEseDía * salas - blocked` y `occupancyRate = booked / disponibles`. Las celdas sin filas valen 0.

### 5. Segmentos

`classifySegments(companies, lowOccupancySlots)` recibe por empresa activa las horas del período actual y del anterior, las reservas y las canceladas. Umbrales (supuestos documentados, ajustables en una constante):

| Segmento | Criterio | Acción |
|---|---|---|
| `top` | Entre el `ceil(25 %)` de empresas con más horas, con horas > 0 | `loyalty_discount` |
| `declining` | Horas previas > 0 y actuales ≤ 70 % de las previas (−30 %, D7) | `retention_offer` |
| `low_usage` | Horas < 25 % del promedio de las empresas activas | `reactivation_incentive` |
| `high_cancellation` | ≥ 4 reservas y ≥ 25 % canceladas | `cancellation_policy_review` |

Solo empresas activas: una dada de baja no es destinataria de promociones. La sugerencia cruzada reutiliza el heatmap de todas las instalaciones del período y toma sus 3 celdas de menor ocupación.

Respuesta: `{ period: { from, to }, previousPeriod: { from, to }, segments: [{ segment, suggestedAction, companies: [{ id, name, bookedHours, previousBookedHours, cancellationRate }] }], lowOccupancySlots: [{ weekday, startTime, occupancyRate }] }`.

### 6. Redondeo

Las horas se informan con 2 decimales y las tasas con 4, redondeando solo al serializar.

## Risks / Trade-offs

- [`generate_series` por registro] → para un año de demo son decenas de miles de franjas, que Postgres agrupa en milisegundos; el filtro usa el índice de `starts_at`.
- [Umbrales de segmentos inventados] → D7 deja los criterios abiertos; se documentan en `docs/decisions.md` como supuestos y viven en una sola constante.
- [Reservas futuras dentro del período] → cuentan como reservadas, igual que las pasadas: el período lo elige el administrador.
