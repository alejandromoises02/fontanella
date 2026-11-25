# Proposal

## Why

Las métricas y segmentos del change 14 (D6, D7) necesitan historia para mostrar algo útil en la demo: con una base recién sembrada no hay ocupación, ni clientes en caída, ni franjas de baja ocupación que sugerir. El seed tiene que cargar semanas de reservas pasadas con patrones reconocibles para que cada segmento de D7 tenga al menos una empresa que lo represente.

## What Changes

- El seed carga, además del catálogo, **12 semanas de reservas pasadas** (días hábiles hasta el día anterior a la ejecución), relativas a la fecha en que se corre, para que la demo nunca quede desactualizada.
- Patrones por empresa, uno por segmento de D7:
  - `Atlas Consulting`: **top**, la que más horas reserva.
  - `Brightline Studio`: **en caída**, sus últimas 4 semanas tienen como máximo la mitad de horas que las 4 anteriores.
  - `Cedar Legal`: **inactiva**, reservaba y no tiene reservas en las últimas 4 semanas.
  - `Driftwood Logistics`: **alta cancelación**, al menos el 30 % de sus reservas fueron canceladas.
- **Franjas vacías** para el heatmap: ninguna reserva confirmada de 08:00 a 09:00 ni los viernes desde las 16:00.
- Algunos **bloqueos de mantenimiento** pasados, que las métricas deben excluir.
- Los registros se insertan directo en la base (D18), respetando las reglas de horario de D11 y el exclusion constraint.
- Volver a correr el seed regenera solo la historia que él mismo creó, sin tocar reservas creadas por usuarios.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `demo-seed`: agrega la historia de reservas con sus patrones y la regla de repetición para esa historia.

## Impact

- **Código:** generador determinista nuevo en `apps/api/src/seed/` y su llamada desde el `main` de `demo-seed.ts`. `seedDemoData` no cambia, así que los tests que siembran solo el catálogo siguen igual.
- **Sin cambios de esquema ni de API.**
- **Fuera de alcance:** reservas futuras de demostración y las métricas en sí (change 14).
