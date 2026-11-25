# Proposal

## Why

El enunciado pide métricas de negocio para entender cómo se usan las salas e instalaciones, qué clientes reservan más y qué períodos tienen baja utilización (D6), y detectar oportunidades comerciales por segmento de cliente (D7). Los datos ya están en `bookings` y la historia de demostración del change 13 los carga con patrones reconocibles; falta exponerlos al administrador.

## What Changes

Cuatro endpoints exclusivos del administrador, todos con `from` y `to` obligatorios (fechas locales `YYYY-MM-DD`, inclusive, hasta 366 días):

- `GET /api/v1/admin/metrics/occupancy?groupBy=room|facility`: por sala o instalación, horas disponibles, reservadas y bloqueadas, y tasa de ocupación. **Las horas disponibles son el horario de atención menos el tiempo bloqueado**, y los bloqueos no cuentan como horas reservadas.
- `GET /api/v1/admin/metrics/companies`: por empresa, horas reservadas, cantidad de reservas, cancelaciones y tasa de cancelación. Incluye empresas dadas de baja, marcadas como inactivas (D12).
- `GET /api/v1/admin/metrics/heatmap?facilityId=`: ocupación por día hábil y franja de 30 minutos.
- `GET /api/v1/admin/metrics/segments`: empresas activas clasificadas en los segmentos de D7 (top, en caída, bajo uso, alta cancelación) con su acción sugerida, más la **sugerencia cruzada**: las franjas de menor ocupación para ofrecer a los clientes de bajo uso.

## Capabilities

### New Capabilities

- `admin-metrics`: métricas de ocupación, uso por empresa, heatmap y segmentación de clientes para el administrador.

### Modified Capabilities

Ninguna.

## Impact

- **Código:** módulo nuevo `modules/metrics` (consultas SQL, cálculos puros de días hábiles y segmentos, rutas) y schemas en `packages/shared`.
- **Sin cambios de esquema:** se usan la columna generada `period` y el índice parcial `bookings_metrics_starts_at_idx` del change 2.
- **Fuera de alcance:** feriados, motor de promociones (D7), exportación de datos y la interfaz (change 19).
