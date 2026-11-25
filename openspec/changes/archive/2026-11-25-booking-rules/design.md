# Design

## Context

No existe todavía `modules/bookings`. D10 define ese módulo como el único con arquitectura hexagonal: el dominio en el centro, sin conocer Fastify ni Kysely, probado con tests unitarios. D11 define las reglas y sus códigos de error; D14 pide tests unitarios de dominio sin base de datos. Node 22 no trae `Temporal`; `Intl.DateTimeFormat` con `timeZone` sí convierte correctamente a `America/Argentina/Buenos_Aires` (verificado: `2026-12-01T11:00:00Z` → martes 08:00).

## Goals / Non-Goals

**Goals:**

- Reglas puras y deterministas: mismas entradas, mismo resultado, sin leer el reloj del sistema.
- Que el caso de uso de creación (change 7) y el de bloqueos (change 11) las reutilicen sin cambios.

**Non-Goals:**

- Feriados.
- Traducción a HTTP: llega con el primer endpoint que las use (change 7).

## Decisions

### 1. Estructura

```
modules/bookings/domain/
  booking-rules.ts        → validateBookingSchedule({ startsAt, endsAt }, now)
  booking-rule-error.ts   → BookingRuleError (code)
  local-time.ts           → toLocalParts(date): fecha, día de la semana, hora y minuto en Argentina
```

### 2. El reloj se recibe como parámetro

`validateBookingSchedule(schedule, now)` recibe `now` en lugar de llamar a `new Date()`. Los tests fijan el momento exacto (por ejemplo, "a las 10:10") sin mocks de tiempo, y el caso de uso del change 7 inyecta un reloj (`() => new Date()`) desde el composition root.

- **Alternativa descartada:** `vi.useFakeTimers()`. Funciona, pero esconde la dependencia del reloj dentro de la función.

### 3. Zona horaria con `Intl`, sin dependencias

`toLocalParts` usa `Intl.DateTimeFormat('en-US', { timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23', ... }).formatToParts()` para obtener año, mes, día, día de la semana, hora y minuto locales. La zona se define en una constante del dominio (D11 supone una sola zona para todas las salas).

- **Alternativa descartada:** sumar un desplazamiento fijo de `-03:00`. Argentina hoy no tiene horario de verano, pero lo tuvo; `Intl` usa la base de zonas horarias del sistema y no requiere tocar el código si cambia.
- **Alternativa descartada:** `date-fns-tz` o `luxon`. Agregan una dependencia para algo que `Intl` resuelve.

### 4. Bloques de 30 minutos sobre el instante UTC

La regla de bloques se verifica sobre el instante (`getTime() % 1_800_000 === 0`). Equivale a minuto `00` o `30` en hora local porque el desplazamiento de Argentina es de horas enteras, y además exige segundos y milisegundos en cero.

### 5. Un error por regla, en orden fijo

`BookingRuleError extends Error` con `code` de tipo `BookingRuleCode` (los cinco códigos de D11). Se lanza el primero que falla, en el orden de la spec: bloques, duración, horario, pasado, anticipación. El orden va de lo más "estructural" a lo que depende del momento actual, para que un horario mal formado no se informe como "en el pasado".

- **Alternativa descartada:** devolver todas las violaciones. El frontend muestra un único mensaje por intento (D11) y el formato de error de la API tiene un solo `code`.

### 6. Anticipación por fecha local

"Hasta 90 días" se compara por fecha local de inicio frente a la fecha local de `now` más 90 días, no por instante exacto: así, a las 18:00 se puede reservar el día 90 a cualquier hora del horario de atención. **Supuesto** registrado en la spec.

### 7. Códigos en `packages/shared`

Los cinco códigos se agregan a `ERROR_CODES` (D11 los define como compartidos con el frontend). El dominio importa el tipo; no importa nada de Fastify ni de Kysely.

## Risks / Trade-offs

- [Base de zonas horarias del sistema] → Node incluye ICU completo por defecto; si una imagen de Docker usara ICU reducido, `Intl` fallaría con la zona. Se verifica en el change 20 al construir la imagen.
- [Sin feriados] → Supuesto documentado; agregarlos es una regla más sobre `toLocalParts`.

## Migration Plan

Sin migraciones ni variables nuevas.
