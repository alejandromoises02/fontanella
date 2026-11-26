# Uso de inteligencia artificial

Cómo se trabajó con IA durante el challenge: qué herramientas se usaron, qué se le delegó, qué sugerencias se tomaron, cuáles no y por qué. Las decisiones técnicas resultantes, con sus alternativas y su justificación, están en [`decisions.md`](./decisions.md). El README resume este documento en su sección "Uso de inteligencia artificial".

## Herramientas

| Herramienta | Uso |
|---|---|
| Claude Code con modelos Claude Opus, Sonnet y Haiku, según la tarea | Asistente de programación: contraste del análisis, sugerencias, borradores de especificaciones e implementación |
| OpenSpec 1.14.2 | Desarrollo guiado por especificaciones (SDD): borradores de propuestas, especificaciones con escenarios y tareas, aprobados antes de implementar |
| Engram 3.7.0 | Memoria persistente del agente: conserva las decisiones y avances entre sesiones |
| Context7 (MCP) | Documentación actualizada de las librerías del stack |
| CodeGraph 1.6.2 | Índice del código para navegación precisa y análisis de impacto |
| Skills `react-19`, `typescript`, `zod-4`, `playwright` (Gentleman-Skills), `frontend-design`, `make-interfaces-feel-better` y `transitions-dev` | Patrones de las tecnologías del proyecto y de diseño de interfaces |
| Búsqueda web del agente | Verificación de afirmaciones técnicas contra documentación oficial y fuentes primarias |

## Forma de trabajo

- **Ideas y decisiones:** cada idea y cada necesidad del proyecto se planteó a la IA para que sugiriera alternativas, riesgos y casos borde, con ventajas y desventajas. Antes de decidir se le pidió explicar los conceptos, comparar las opciones con ejemplos y verificar los datos con fuentes. La mayoría de las sugerencias se tomó; las que no se ajustaban al proyecto se descartaron o se corrigieron, con el motivo que se detalla abajo.
- **Especificación (SDD con OpenSpec):** para cada funcionalidad, el agente generó un borrador de propuesta, especificaciones con escenarios, design y tareas. Cada borrador se revisó y se ajustó antes de aprobarlo.
- **Implementación (TDD):** cada escenario se convirtió en un test que primero se ve fallar (RED) y después pasa con la implementación; el RED queda registrado en las tareas de OpenSpec. Ningún commit tiene tests en rojo, y cada commit se hizo después de revisarlo.
- **Revisión del resultado:** después de cada implementación se revisó el código y se probó el resultado en el navegador, en escritorio y en teléfono; cuando algo no cumplía lo esperado, se pidieron correcciones.

## Cómo se usó la IA en cada etapa

**Análisis y diseño**
- Lectura del enunciado, incluida una revisión de seguridad del PDF en busca de *prompt injections* (texto oculto, JavaScript, enlaces y adjuntos). Resultado: limpio.
- Comparación de alternativas para cada decisión técnica, con tablas sobre los casos concretos del proyecto y datos verificados con fuentes: licencias, estado de mantenimiento, descargas en npm y compatibilidad entre versiones.
- Revisión del plan contra el enunciado. Así aparecieron huecos, como E2E solo opcionales, un seed sin historial que dejaba vacío el dashboard, una API sin documentación y la falta de CI, y se incorporaron.

**Configuración del entorno**
- Búsqueda de skills para el stack y revisión de su contenido antes de instalarlas, porque se convierten en instrucciones para el agente: frases típicas de *prompt injection*, caracteres Unicode invisibles y llamadas de red en los scripts.
- Análisis de compatibilidad entre cinco skills de diseño, para no cargar indicaciones contradictorias.

**Especificación e implementación**
- Borradores de OpenSpec para cada funcionalidad, revisados antes de implementar.
- Implementación con TDD del backend, la interfaz y los tests unitarios, de integración contra PostgreSQL real y E2E.
- Consulta de las versiones en npm y de las APIs en Context7 antes de escribir código. Así se detectaron la incompatibilidad de TypeScript 7 con typescript-eslint y riesgos de librerías, como que `@fastify/jwt` acepta también el header `Authorization`.

**Diseño de la interfaz**
- Prototipos con datos reales para cada patrón nuevo (grilla, administración, métricas y pantallas angostas), aprobados o ajustados antes de implementar.
- Verificación visual de cada pantalla con capturas en escritorio y en teléfono.

**Entrega**
- Stack completo en Docker con Nginx, verificado con los E2E contra el stack.
- Borrador del README.
- Revisión final de solo lectura de todo el código. Encontró tres problemas, que se corrigieron: la lista de horarios del bloqueo no se actualizaba cuando la API rechazaba el bloqueo, dos tests dependían del reloj real y el CI no compilaba la interfaz.

## Sugerencias de la IA que no se tomaron, y por qué

| Sugerencia | Qué se hizo | Por qué |
|---|---|---|
| La regla de la skill de React de no memoizar nunca | Se reemplazó por una guía de memoización justificada, y se agregó la regla de evitar `useEffect` salvo que sea necesario | La regla solo vale con el React Compiler activo, que el proyecto no usa |
| Promociones basadas en un ranking de los clientes que más reservan | Segmentos de clientes top, en caída, de bajo uso y de alta cancelación, con una sugerencia cruzada de franjas de baja ocupación | Las oportunidades de crecimiento también están en los clientes que reservan poco o que están dejando de reservar |
| Activar un tiempo de preparación entre reservas | El mecanismo quedó implementado, pero en 0 | Es tiempo que no se puede vender: activarlo es una decisión comercial del cliente, no una regla técnica |
| Inhabilitar a un cliente cancelando sus reservas de forma automática | Baja con una vista previa de las reservas que se cancelan, y confirmación explícita | El administrador tiene que saber qué va a cancelar antes de hacerlo |
| Permitir que el administrador cancele reservas en curso | Ni el administrador ni el cliente pueden cancelar una reserva que ya empezó | Una reserva que empezó se considera cumplida; la misma regla tiene que valer para todos |
| Commitear los tests en rojo para mostrar el TDD | Todo commit pasa los tests, y el RED se registra en las tareas de OpenSpec | Un commit en rojo deja la rama rota en ese punto del historial |
| React Hook Form, date-fns y Recharts para la interfaz | No se incorporaron | Los formularios son cortos, `Intl` resuelve la zona horaria y los gráficos tienen una sola serie: cada librería habría sido una dependencia sin un problema real que resolver |
| Desplazamiento horizontal de la grilla en un teléfono | Una sala por vez, con pestañas | Fuera de los menús, el desplazamiento horizontal se descubre poco y compite con el gesto vertical |
| Hacer configurable el límite de inicios de sesión de la API para los E2E | Los E2E reutilizan las sesiones: dos inicios de sesión en toda la suite | Resuelve el problema sin tocar la API y es más eficiente |
| Las skills de diseño `impeccable` y `ui-ux-pro-max` | Se instalaron `frontend-design`, `make-interfaces-feel-better` y `transitions-dev` | Se superponían con `frontend-design` y ejecutan binarios o scripts propios |

## Errores de la IA detectados

Algunos los detectaron los tests y otros aparecieron en la revisión o al probar en el navegador:

- Un check de cancelación del modelo de datos aceptaba una reserva confirmada con un solo dato de cancelación.
- Un test de concurrencia ("una reserva exitosa y nueve rechazadas") no probaba concurrencia real: también pasaría con inserciones en serie. Se agregó un test determinista con una transacción abierta.
- Helmet y el rate limit quedaron registrados donde no alcanzaban a las rutas, y `RATE_LIMIT_MAX` se ignoraba al iniciar el servidor.
- Tests que pasaban antes de implementar por la razón equivocada, porque la ruta o el error esperado todavía no existían.
- Un error de CSP con los estilos de Swagger UI que los tests no cubrían, detectado al probar la documentación en el navegador.
- El formulario de bloqueo ofrecía horarios pasados y ocupados, y el de cancelación decía "reserva" en un bloqueo.
- El menú de cuenta hacía parpadear la aplicación en el modo dispositivo del navegador: ensanchaba la página y el navegador la reescalaba en un ciclo.
- Tests que dependían del reloj real y fallaban según la hora de ejecución.
- Escenarios de especificación con valores mal calculados, corregidos con los datos reales antes de implementar.
- Una secuencia de commits mal armada, que se deshizo y se rehízo verificando cada commit por separado.
