# Proposal

## Why

Hoy, para reservar varias horas, el cliente hace clic en el bloque de inicio y después busca el fin en una lista de hasta 24 horarios. Marcar el rango directamente en la grilla es más rápido y menos propenso a errores: presionar en las 08:30, arrastrar hasta el bloque de las 15:30 y, al soltar, ver el formulario con el fin ya puesto a las 16:00. Estaba previsto en el prototipo de diseño y se adelanta del change 21, porque la grilla ya muestra los tramos con sus horarios y el arrastre completa esa experiencia.

## What Changes

- **Selección arrastrando:** al presionar sobre un bloque libre y arrastrar sobre bloques libres de la misma sala, los bloques del rango se marcan mientras se arrastra. Al soltar, se abre el formulario de reserva con el inicio en el primer bloque y el fin al final del último.
- El rango se extiende hacia abajo o hacia arriba desde el bloque donde se presionó, y no avanza sobre bloques que no estén libres, sobre otra sala ni más allá de la duración máxima configurada (`GET /api/v1/booking-rules`).
- **Clic simple sin arrastrar:** sigue abriendo el formulario con 30 minutos.
- **Teclado:** sin cambios; Enter abre el formulario y el fin se elige en su lista.
- **Cancelar el arrastre:** con Escape se descarta la selección sin abrir el formulario.
- **E2E:** arrastrar de 08:30 a 15:30, ver el fin precargado a las 16:00, confirmar y ver el tramo "08:30 a 16:00".

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `web-booking`: se agrega la selección arrastrando y el formulario acepta un fin inicial distinto de 30 minutos cuando viene de un arrastre.

## Impact

- **Código:** `apps/web/src/booking` (grilla, página de reserva, formulario) y un E2E nuevo. Sin cambios en la API.
- **Fuera de alcance:** la barra inferior de confirmación del prototipo (change 21) y arrastrar entre salas distintas.
