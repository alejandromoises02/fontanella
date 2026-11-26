# Design

## Context

- `AvailabilityGrid` dibuja cada bloque libre como un `<button>` y los demás como tramos ubicados con `grid-row` (change `configurable-booking-duration`). `onSelect({ room, slotIndex })` abre el formulario.
- `BookingModal` calcula los fines con `endOptions(slots, startIndex, maxDurationMinutes)` y arranca con el primero.
- `BookPage` ya tiene `bookingRules` cargadas antes de abrir el formulario.

## Goals / Non-Goals

**Goals:**

- El arrastre funciona con mouse, lápiz y toque, con una sola implementación.
- El clic y el teclado conservan el comportamiento actual.

**Non-Goals:**

- Barra inferior de confirmación (change 21).
- Arrastrar entre salas.

## Decisions

### 1. Rango como función pura

`dragRange(slots, anchorIndex, targetIndex, maxDurationMinutes)` devuelve `{ startIndex, endIndex }`: avanza desde el bloque presionado hacia el objetivo, en cualquiera de las dos direcciones, mientras los bloques sean `free` y la cantidad no supere el máximo (`maxDurationMinutes / 30`, o sin tope si es `null`). Se prueba con tests unitarios.

### 2. Pointer events con captura

- `pointerdown` sobre un bloque libre guarda `{ roomId, anchorIndex, targetIndex }` en estado de la grilla y llama a `setPointerCapture`.
- `pointermove` en el cuerpo de la grilla obtiene el bloque bajo el puntero con `document.elementFromPoint` y sus atributos `data-room` y `data-slot`; si es de la misma sala, actualiza `targetIndex`. Con captura, el movimiento llega aunque el dedo o el mouse pase sobre otros elementos.
- `pointerup` abre el formulario con `onSelect({ room, slotIndex: startIndex, endIndex })`. Si no hubo movimiento a otro bloque, equivale a un clic de 30 minutos.
- Escape (`keydown` en `window` mientras hay arrastre) y `pointercancel` descartan la selección.
- Los bloques libres tienen `touch-action: none` para que el arrastre con el dedo no desplace la página; el resto de la grilla conserva el desplazamiento.

- *Alternativa:* `pointerenter` en cada bloque. Se descarta: con toque, el navegador no dispara `pointerenter` en los elementos sobre los que se desliza el dedo.

### 2b. Desplazamiento automático durante el arrastre

`elementFromPoint` solo ve lo que está en pantalla: en una ventana de 720 px de alto, el bloque de las 15:30 queda fuera de la vista y el arrastre se cortaba en el último bloque visible (lo detectó el E2E). Mientras hay un arrastre, un `requestAnimationFrame` desplaza la página cuando el puntero está a menos de 48 px del borde inferior o del borde superior (debajo del encabezado fijo de 60 px), también con el puntero quieto, y vuelve a calcular el bloque bajo el puntero. La coordenada vertical se acota a la ventana antes de consultar `elementFromPoint`.

### 3. Formulario

`SlotSelection` suma `endIndex` opcional. `BookingModal` arranca con el fin del bloque `endIndex` si existe entre las opciones, y si no, con la primera. El clic de teclado (Enter) sigue enviando solo `slotIndex`.

### 4. Marca visual

Los bloques del rango reciben `data-selecting` mientras se arrastra: se pintan con el color primario y el primero muestra "HH:MM a HH:MM". El cambio es de color y no de tamaño, para no reproducir el scroll momentáneo corregido en el change anterior.

### 5. Tests

- Unitarios de `dragRange` con los escenarios del spec.
- Componentes: `fireEvent.pointerDown/Move/Up` con `document.elementFromPoint` simulado (jsdom no calcula posiciones).
- E2E con `page.mouse` sobre las posiciones reales de los bloques.

## Risks / Trade-offs

- [`touch-action: none` en bloques libres impide desplazar la página arrastrando sobre ellos en celulares] → Se puede desplazar desde la columna de horas, los encabezados o los tramos ocupados; documentado como limitación.
- [jsdom no calcula posiciones] → Los tests de componentes simulan `elementFromPoint`; el E2E cubre el comportamiento real del navegador.
