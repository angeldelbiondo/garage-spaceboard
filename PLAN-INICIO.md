# Plan de inicio de Garage Spaceboard

**Objetivo del primer ciclo:** terminar un viaje corto, entender qué registró el teléfono y volver a encontrarlo en el iPhone. El costo se calcula con supuestos visibles. La señal de valor es que la persona quiera volver a abrirlo después de su siguiente viaje real.

| Etapa | Qué se entrega | Prueba para avanzar |
|---|---|---|
| 1. Rutas en primer plano | Demo, viaje manual, registro GPS explícito, revisión del resumen y edición local. Distancia, duración, velocidad disponible y estimación de combustible. | En iPhone, abrir la demo sin permiso. Rechazar ubicación y guardar a mano. Iniciar un viaje corto antes de salir, comparar distancia con el odómetro, terminar, guardar, cerrar y volver a abrir. Editar un dato y comprobar que queda una sola fila. |
| 2. Historial útil del carro | Reutilizar guardado, edición y recuperación para combustible, kilometraje, reparación y recordatorio manual. Estimar con rendimiento del carro y precio por litro. Evaluar referencias de precio de Panamá con localidad, vigencia, combustible y fuente. | Guardar el gasto de ayer sin odómetro, corregirlo y conservar la fecha. Comparar estimado del viaje con los datos del carro y mostrar qué falta si no se puede calcular. Probar exportar y restaurar antes de depender del historial. |
| 3. Viaje con pantalla bloqueada | Ensayo en compilación de desarrollo con Expo Location y TaskManager. Pedir permiso en segundo plano después de explicar el uso. Asegurar un inicio y fin visibles, preservar tramos parciales y poder apagar el seguimiento. | Comparar batería y distancia con un recorrido conocido. Probar permiso revocado, precisión reducida, bloqueo, interrupciones, reinicio y cierre forzado en iPhone y Android. |
| 4. Contexto y hábitos | Resúmenes semanales, rutas frecuentes, tiempos habituales y desviaciones respecto a tus propios viajes. Confirmar qué trayectos pertenecen al carro antes de agruparlos. | Comparar patrones con registros confirmados por la persona. Mostrar cuántos viajes respaldan cada comparación y ofrecer borrar o corregir un viaje. |
| 5. Llegada y velocidad de vía | Evaluar destinos, tráfico y cobertura de límites por separado, con costo y cobertura local antes de elegir proveedor. | Contrastar ETA y límites en rutas reales de Panamá. Mostrar fecha o ausencia del dato y evitar indicaciones que requieran mirar o manejar el teléfono conduciendo. |

## Cómo lo hizo o lo haría Duolingo

| Decisión del ciclo | Referencia y adaptación |
|---|---|
| Acceso y ejemplo | El recorrido de Duolingo muestra qué hacer a continuación. Rutas da una acción clara y una muestra antes de pedir permiso. Aplicar este patrón al permiso es una hipótesis del proyecto. [Pantalla de inicio de Duolingo](https://blog.duolingo.com/new-duolingo-home-screen-design/) |
| Estadísticas y confirmación | Tipografía redondeada, números legibles, naranja de taller, botón con relieve y confirmación verde que dice dónde quedó el viaje. Comprobar que la persona distingue las cifras de ejemplo y del viaje propio. [Rediseño de pestañas](https://blog.duolingo.com/core-tabs-redesign/) |
| Interrupciones | Duolingo comunica el estado y protege lo avanzado cuando hay fallos. Aplicamos ese criterio al tramo parcial, el permiso rechazado y el reintento de guardado. [Recuperación de rachas](https://blog.duolingo.com/protecting-streaks-from-site-issues/) |
| Revisión | Revisar cada función estética o funcional contra esta pregunta. Registrar la fuente, la adaptación y una prueba que se pueda repetir. Comparar éxito y recuperación con los mismos datos de ejemplo. [Bird’s Eye](https://blog.duolingo.com/birds-eye-a-powerful-tool-for-exploring-app-screenshots/) |

## Qué mide este corte

- **Distancia del teléfono y tiempo transcurrido.** Se filtran saltos y ruido con umbrales provisionales. Una interrupción queda marcada como parcial. Las coordenadas se usan en memoria y SQLite guarda el resumen, sin un mapa de posiciones. El borrador vive mientras la app sigue abierta; hay que guardar antes de cerrarla.
- **Velocidad de ubicación.** Se muestra cuando hay una lectura reciente. En el resumen se distingue la máxima registrada. La velocidad de la vía, la ETA y el tráfico requieren otras fuentes. La distancia acumulada de GPS tampoco equivale al odómetro.
- **Combustible.** Distancia en km ÷ rendimiento en km/L × precio por litro. El ejemplo ficticio usa 24 km, 12 km/L y $1.10/L para estimar 2 L y $2.20. Si faltan datos reales, la interfaz indica qué falta. El precio y el rendimiento se guardan junto al viaje. [Investigación de ubicación y precios](investigacion-rutas.md)

## Avance al 14 de noviembre de 2026

La app compartida está en `movil/`. Usa Expo 58, React Native 0.88, React 19.3, TypeScript, Router, SQLite, Location y Zod. Se comprobó el grafo con Expo Doctor y Expo Install. La vista de Windows ejecuta la misma interfaz de React Native y usa SQLite en el navegador. La exportación de JS para iOS y Android ya pasó; el GPS y la integración de permisos nativos requieren el dispositivo. La [guía para abrir la app](movil/README.md) lleva al primer ensayo.
