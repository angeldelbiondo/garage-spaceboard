# Plan de inicio de Garage Spaceboard

**Objetivo del primer ciclo:** terminar un viaje corto, entender qué registró el teléfono y volver a encontrarlo en el iPhone. El costo se calcula con supuestos visibles. La señal de valor es que la persona quiera volver a abrirlo después de su siguiente viaje real.

| Etapa | Qué se entrega | Prueba para avanzar |
|---|---|---|
| 1. Rutas en primer plano | Demo, viaje manual, registro GPS explícito, revisión del resumen y edición local. Distancia, duración, velocidad disponible y estimación de combustible. | En iPhone, abrir la demo sin permiso. Rechazar ubicación y guardar a mano. Iniciar un viaje corto antes de salir, comparar distancia con el odómetro, terminar, guardar, cerrar y volver a abrir. Editar un dato y comprobar que queda una sola fila. |
| 2. Historial útil del carro | Reutilizar guardado, edición y recuperación para combustible, kilometraje, reparación y recordatorio manual. Estimar con rendimiento del carro y precio por litro. Evaluar referencias de precio de Panamá con localidad, vigencia, combustible y fuente. | Guardar el gasto de ayer sin odómetro, corregirlo y conservar la fecha. Comparar estimado del viaje con los datos del carro y mostrar qué falta si no se puede calcular. Probar exportar y restaurar antes de depender del historial. |
| 3. Viaje con pantalla bloqueada | Ensayo en compilación de desarrollo con Expo Location y TaskManager. Pedir permiso en segundo plano después de explicar el uso. Asegurar un inicio y fin visibles, preservar tramos parciales y poder apagar el seguimiento. | Comparar batería y distancia con un recorrido conocido. Probar permiso revocado, precisión reducida, bloqueo, interrupciones, reinicio y cierre forzado en iPhone y Android. |
| 4. Contexto y hábitos | Resúmenes semanales, rutas frecuentes, tiempos habituales y desviaciones respecto a tus propios viajes. Confirmar qué trayectos pertenecen al carro antes de agruparlos. | Comparar patrones con registros confirmados por la persona. Mostrar cuántos viajes respaldan cada comparación y ofrecer borrar o corregir un viaje. |
| 5. Llegada y velocidad de vía | Evaluar destinos, tráfico y cobertura de límites por separado, con costo y cobertura local antes de elegir proveedor. | Contrastar ETA y límites en rutas reales de Panamá. Mostrar fecha o ausencia del dato y evitar indicaciones que requieran mirar o manejar el teléfono conduciendo. |

## Alcance del lanzamiento público (decidido con Angel, 14 de noviembre de 2026)

La primera impresión pública ocurre una vez, así que el lanzamiento en tiendas llega con los cinco pilares funcionando juntos. Las etapas anteriores se prueban en privado (Expo Go o TestFlight) con personas que saben que la app está en construcción.

| Pilar | Qué incluye en la versión 1 |
|---|---|
| Garaje | Varios carros por persona. Historial de mantenimientos con lista de trabajos y costo (servicio de 25,000 km: aceite, filtro) y reparaciones con piezas y costo. Fotos guardadas en el teléfono. |
| Registrar | Botón que despliega los tipos de registro hacia arriba. |
| Recordatorios | Por fecha o por km, con tono amable y periódico (presión de llantas una vez al mes). Un mantenimiento registrado actualiza el siguiente recordatorio. |
| Rutas | Viajes automáticos, resumen semanal y combustible estimado. El consumo empieza con un estimado por modelo y motor, marcado como estimado, y se ajusta con las cargas reales de la persona. |
| IA | Expediente del carro por voz o texto y consultas sobre el vehículo. Voz a texto en el teléfono. Tope de US$0.25 de API por suscriptor en cada ciclo de cobro (DeepSeek: unas 200–400 consultas con los supuestos de la investigación). Sin enviar ubicación al proveedor. |
| Mascota | Un personaje propio de la app al estilo de Duolingo: acompaña confirmaciones, progreso y avisos sin interrumpir ni añadir ruido. |

**Datos y privacidad.** Sin cuenta, sin servidor y sin base de datos propia en la versión 1. Los datos y fotos viven en el teléfono y se respaldan con el respaldo del sistema de la persona (iCloud en iOS; respaldo automático de Google en Android, límite de 25 MB por app) más un botón para exportar e importar el garaje. Comprobar la restauración en un teléfono antes de lanzar. La suscripción va atada a la cuenta de la tienda. La analítica es anónima, sin ubicación ni contenido de registros, declarada en la etiqueta de privacidad y desactivable. Revisión legal liviana antes de lanzar, porque el mercado es América en inglés, español y portugués.

**Después del lanzamiento.** Cuenta y sincronización en la nube como función de pago cuando los ingresos la cubran.

**Orden de construcción.** 1) Garaje, Registrar y Recordatorios en Expo Go. 2) Rutas con GPS en segundo plano (requiere Apple Developer y compilación propia). 3) IA con expediente y voz. 4) Notificaciones al estilo Duolingo sobre los datos anteriores. Cada paso se prueba con un grupo privado antes del siguiente.

**Modelo de datos.** Versión 2 de SQLite en `movil/src/datos/garaje.ts`, con reglas en su encabezado y pruebas en `movil/pruebas/garaje.test.mts`. Las tablas son carros, recordatorios, eventos (una sola línea de tiempo por carro), items (trabajos y piezas), fotos, mensajes de IA y viajes por carro. Odómetro actual, km/L medido, precio por litro y próximo aviso se calculan al leer. La migración conserva los viajes ya guardados. El viaje manual queda como función terciaria; el centro de Rutas es el viaje automático.

**IA sin servidor propio.** La llave de DeepSeek no puede ir dentro de la app y el tope por suscriptor necesita contarse fuera del teléfono. Hace falta una función en la nube mínima, sin base de datos, que guarde la llave, verifique la suscripción y lleve el consumo del ciclo. Elegirla antes del paso 3.

**Precio a evaluar.** US$3.99/mes. Con la comisión de 15% de pequeñas empresas y el tope de IA de US$0.25, quedan unos US$3.14 por suscriptor antes de impuestos; US$500/mes requieren unos 160 suscriptores.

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
