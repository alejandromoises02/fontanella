# Design

## Context

`buildDemoHistory` recorre cada día hábil y cada sala, y llena la sala desde las 09:00 con reservas de 1 a 3 horas separadas por huecos de 0 a 2 horas; la empresa de cada reserva se elige por pesos y la cancelación por una tasa (45 % Driftwood, 5 % el resto). Los tests de `demo-history.test.ts` y el de segmentos de `admin-metrics.test.ts` verifican los patrones.

## Goals / Non-Goals

**Goals:**

- Volumen por empresa y por semana definido explícitamente, no como consecuencia de llenar salas.
- Cancelaciones de ejemplo deterministas, para que la demo sea igual en cada ejecución.

**Non-Goals:**

- Cambiar los umbrales de los segmentos o la ventana de 12 semanas.

## Decisions

### 1. Plan semanal por empresa

Una tabla `WEEKLY_PLAN` define, por empresa, la cantidad de reservas por semana en las 8 semanas previas y en las últimas 4, y el rango de duración en bloques de 30 minutos (Atlas de 4 a 6 bloques para seguir siendo la de más horas). Para cada semana y empresa se eligen con el generador pseudoaleatorio con semilla un día hábil, una sala y un inicio entre las 09:00 y el cierre (16:00 los viernes) menos la duración; si se superpone con un registro de la misma sala, se reintenta hasta 30 veces.

- *Alternativa:* bajar la probabilidad de ocupar cada hueco. Se descarta: el volumen seguiría dependiendo de la cantidad de salas y no garantiza un tope por empresa.

### 2. Cancelaciones deterministas

Driftwood cancela una de cada dos reservas. Atlas cancela su 3.ª y su 30.ª reserva; Brightline, su 5.ª; Cedar, su 4.ª. Así las cantidades no dependen del azar.

### 3. Bloqueo de mantenimiento

El bloqueo de las 09:00 a las 13:00 de la quinta semana en la primera sala de cada instalación se crea antes que las reservas, para que el control de superposición lo respete.

## Risks / Trade-offs

- [Ocupaciones del dashboard mucho más bajas] → Representan una operación real con cuatro clientes; los segmentos y las franjas de baja ocupación se mantienen y lo verifican los tests existentes.
