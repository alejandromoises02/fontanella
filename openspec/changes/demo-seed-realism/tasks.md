# Tasks

Cada grupo es un commit. Por cada escenario se registra el RED observado (test y motivo del fallo) antes de implementar.

## 1. Historia con volumen realista

Commit propuesto: `feat(api): seed a realistic demo history`

- [x] 1.1 Escribir los tests de "Volumen realista de la historia" (máximo 5 reservas por semana y empresa, Atlas con al menos 2 en cada semana, como máximo 2 canceladas para Atlas, Brightline y Cedar y al menos una entre las tres) y registrar el RED
- [x] 1.2 Reemplazar el llenado por sala por el plan semanal y las cancelaciones deterministas (design, decisiones 1 a 3); verificar GREEN, que los tests existentes de la historia y el de segmentos siguen en verde, y medir la cantidad de reservas por empresa
- [x] 1.3 Verificar `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde

## Registro de RED observado

| Tarea | Test | Motivo del fallo |
|---|---|---|
| 1.1 | `test/seed/demo-history.test.ts` (2 tests por cada una de las 3 fechas de ejecución) | El generador llenaba cada sala casi todo el día: más de 5 reservas por semana por empresa y decenas de canceladas para Atlas, Brightline y Cedar |

## Notas de implementación

- Volumen medido con la fecha del 26 de noviembre: 180 reservas y 2 bloqueos en 12 semanas (antes, 1.035 reservas). Atlas 60 (5 por semana, 2 canceladas), Brightline 48 (1 cancelada), Cedar 24 (1 cancelada), Driftwood 48 (24 canceladas). El test de segmentos de `admin-metrics` sigue reconociendo a cada empresa en su segmento.
- Historia reemplazada en la base local con el seed: las 35 reservas creadas fuera del seed se conservaron.

## Workflow follow-up

- Archivar el change después de su revisión.
