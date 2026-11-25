# Design

## Context

`seedDemoData` carga facilities, rooms, companies y users con identificadores fijos y `onConflict doNothing`; varios tests de HTTP la usan para tener solo el catálogo. `db:seed` ejecuta su `main`. Las reglas de horario viven en `domain/booking-rules.ts` y las conversiones de hora local en `domain/local-time.ts` (`toLocalParts`, `addLocalDays`, `localTimeToInstant`). El exclusion constraint `bookings_no_overlap` ignora los registros cancelados, y la tabla permite insertar `created_at`.

## Goals / Non-Goals

**Goals:**
- Historia determinista para una fecha dada, así los tests pueden verificar los patrones con un `now` fijo.
- Generación separada de la persistencia, para probar las reglas sin base de datos.

**Non-Goals:**
- Distribuciones estadísticas realistas: alcanza con que los patrones de D7 sean evidentes.
- Reservas futuras de demostración.

## Decisions

### 1. Generador puro y función de persistencia separada

`seed/demo-history.ts` exporta:

- `buildDemoHistory(now)`: devuelve las filas a insertar, sin tocar la base.
- `seedDemoHistory(db, now)`: borra la historia anterior e inserta la nueva en una transacción.

El `main` de `demo-seed.ts` llama a `seedDemoData` y después a `seedDemoHistory(db, new Date())`. `seedDemoData` no cambia, para no sumar cientos de reservas a los tests que solo necesitan el catálogo.

### 2. Aleatoriedad con semilla fija

Un PRNG `mulberry32` con semilla constante decide duraciones, huecos y empresas. Para la misma fecha de ejecución el resultado es idéntico, y por eso la segunda ejecución del mismo día deja los mismos registros. La semilla no depende de la fecha: cambiar de día solo desplaza el calendario.

### 3. Algoritmo por sala y día

```
por cada día hábil de los 84 días anteriores a hoy (fecha local):
  por cada sala:
    cursor = 09:00
    fin del día = 16:00 si es viernes, 20:00 si no
    mientras quede lugar:
      cursor += hueco aleatorio (0 a 2 h, en bloques de 30 min)
      duración aleatoria (1 a 3 h), recortada al fin del día
      empresa = elección ponderada según la semana
      cancelada = Driftwood con probabilidad 0,45; otras 0,05
      cursor = fin de la reserva
```

Pesos por empresa:

| Empresa | Semanas 1 a 8 | Últimas 4 semanas |
|---|---|---|
| Atlas | 0,40 | 0,55 |
| Brightline | 0,30 | 0,08 |
| Cedar | 0,15 | 0 |
| Driftwood | 0,15 | 0,37 |

Con estos pesos, en las últimas 4 semanas Brightline queda cerca de un tercio de sus horas previas y Atlas mantiene el primer lugar con margen amplio. Los tests verifican los umbrales del spec, no los pesos.

Las franjas vacías salen del propio algoritmo: el cursor arranca a las 09:00 y los viernes cierra a las 16:00.

### 4. Bloqueos de mantenimiento

En la semana 6 se reserva el martes de 09:00 a 13:00 en la primera sala de cada instalación para un bloqueo `maintenance` creado por el administrador, y el generador no pone reservas en ese tramo.

### 5. Identidad de la historia y repetición

Las filas usan UUIDs con el prefijo fijo `60000000-0000-4000-8000-` y un contador de 12 dígitos. Ese prefijo identifica la historia del seed:

```
BEGIN
  DELETE FROM bookings WHERE id BETWEEN '60000000-0000-4000-8000-000000000000'
                                     AND '60000000-0000-4000-8000-ffffffffffff'
  INSERT ... ON CONFLICT DO NOTHING     -- también omite violaciones del exclusion constraint
COMMIT
```

`ON CONFLICT DO NOTHING` sin columnas cubre el exclusion constraint, así que un tramo que choca con una reserva real se omite sin error. Las reservas creadas por usuarios tienen UUIDs aleatorios y nunca caen en ese rango por la versión y la variante del prefijo.

**Alternativa descartada:** marcar la historia con una columna nueva (`is_demo`). Requiere migración por un dato de demostración.

### 6. Fechas de auditoría

`created_at` es 3 días antes del inicio y `cancelled_at`, 1 día antes, para que la historia sea coherente con "una cancelación ocurre antes del inicio" y no figure creada el día del seed.

## Risks / Trade-offs

- [Un día de ejecución cuyo calendario rompa un umbral por azar] → los pesos dejan margen amplio y el test de patrones corre sobre tres fechas distintas, incluida una que cruza un cambio de mes.
- [Volumen] → unas 1.200 filas; se insertan en lotes de 500 dentro de la transacción.
- [Prefijo fijo de UUID] → es una convención solo del seed; se documenta en el código de la historia.
