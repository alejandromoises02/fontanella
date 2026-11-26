# Proposal

## Why

La historia de demostración llena cada sala casi todo el día: 1.035 reservas en 12 semanas para cinco salas, con la empresa principal en casi ocho reservas por día hábil. Con ese volumen, la vista "Mis reservas" de una empresa tiene más de 20 páginas de historial y decenas de cancelaciones, algo que no representa a una empresa cliente real y dificulta evaluar la interfaz. Los patrones que necesitan las métricas (empresa principal, en caída, inactiva y con muchas cancelaciones) dependen de proporciones, no del volumen, y se pueden conservar con cantidades realistas.

## What Changes

- **Volumen semanal por empresa:** Atlas, 5 reservas por semana; Brightline, 5 por semana en las primeras 8 semanas y 2 en las últimas 4; Cedar, 3 por semana en las primeras 8 semanas y ninguna después; Driftwood, 4 por semana.
- **Cancelaciones:** Atlas tiene dos cancelaciones de ejemplo y Brightline y Cedar una cada una; Driftwood cancela la mitad de sus reservas, para seguir representando el segmento de alta cancelación.
- **Se conservan:** las 12 semanas, las reglas de horario, la ausencia de superposiciones, el bloqueo de mantenimiento por instalación, las franjas sin reservas (08:00 a 09:00 y viernes desde las 16:00), la autoría y la repetibilidad.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `demo-seed`: la historia define un volumen semanal acotado por empresa y una cantidad máxima de cancelaciones para las empresas sin patrón de cancelación.

## Impact

- **Código:** `apps/api/src/seed/demo-history.ts` y sus tests. Sin cambios de esquema ni de API.
- **Datos de demostración:** al volver a ejecutar `pnpm db:seed`, la historia creada por el seed se reemplaza por la nueva; las reservas creadas fuera del seed no se modifican (requisito existente).
- **Métricas:** las ocupaciones del dashboard bajan a valores realistas y los segmentos se mantienen.
