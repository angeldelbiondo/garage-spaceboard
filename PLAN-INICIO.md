# Plan de inicio de Garage Spaceboard

**Objetivo del primer ciclo:** terminar un viaje corto, entender qué registró el teléfono y volver a encontrarlo en el iPhone. El costo se calcula con supuestos visibles. La señal de valor es que la persona quiera volver a abrirlo después de su siguiente viaje real.

| Etapa | Qué se entrega | Prueba para avanzar |
|---|---|---|
| 1. Rutas en primer plano | Demo, viaje manual, registro GPS explícito, revisión del resumen y edición local. Distancia, duración, velocidad disponible y estimación de combustible. | En iPhone, abrir la demo sin permiso. Rechazar ubicación y guardar a mano. Iniciar un viaje corto antes de salir, comparar distancia con el odómetro, terminar, guardar, cerrar y volver a abrir. Editar un dato y comprobar que queda una sola fila. |
| 2. Historial útil del carro | Reutilizar guardado, edición y recuperación para combustible, kilometraje, reparación y recordatorio manual. Estimar con rendimiento del carro y precio por litro. Evaluar referencias de precio de Panamá con localidad, vigencia, combustible y fuente. | Guardar el gasto de ayer sin odómetro, corregirlo y conservar la fecha. Comparar estimado del viaje con los datos del carro y mostrar qué falta si no se puede calcular. Probar exportar y restaurar antes de depender del historial. |
| 3. Viaje con pantalla bloqueada | Ensayo en compilación de desarrollo con Expo Location y TaskManager. Pedir permiso en segundo plano después de explicar el uso. Asegurar un inicio y fin visibles, preservar tramos parciales y poder apagar el seguimiento. | Comparar batería y distancia con un recorrido conocido. Probar permiso revocado, precisión reducida, bloqueo, interrupciones, reinicio y cierre forzado en iPhone y Android. |
| 4. Contexto y hábitos | Resumen semanal de viajes guardados y selección por carro confirmado. Rutas frecuentes, tiempos habituales y desviaciones quedan para el siguiente corte de contexto. | Comparar el resumen con sus viajes, mostrar cuántos aportan a cada cifra y comprobar que al corregir uno el resumen se actualiza. |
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
| ~~Mascota~~ | Pospuesta por Angel el 15 de noviembre de 2026, sin fecha, con el paso al look adulto. Si vuelve, la dibuja un ilustrador, no una IA. |

**Datos y privacidad.** Sin cuenta, sin servidor y sin base de datos propia en la versión 1. Los datos y fotos viven en el teléfono y se respaldan con el respaldo del sistema de la persona (iCloud en iOS; respaldo automático de Google en Android, límite de 25 MB por app) más un botón para exportar e importar el garaje. Comprobar la restauración en un teléfono antes de lanzar. La suscripción va atada a la cuenta de la tienda. La analítica es anónima, sin ubicación ni contenido de registros, declarada en la etiqueta de privacidad y desactivable. Revisión legal liviana antes de lanzar, porque el mercado es América en inglés, español y portugués.

**Después del lanzamiento.** Cuenta y sincronización en la nube como función de pago cuando los ingresos la cubran.

**Orden de construcción (aprobado por Angel el 15 de noviembre de 2026; reemplaza el anterior GPS → IA → notificaciones).**

| Fase | Qué se entrega | Prueba para avanzar |
|---|---|---|
| 0. Terminar Garaje (actual) | 1) Ficha del carro con el look adulto. 2) Consumo por modelo y versión con fuente, marcado como estimado, en L/100 km (km/L como alternativa). 3) Guardar y restaurar una copia del garaje. 4) Más modelos con foto (26 → ~60). 5) Pintar la foto con el color elegido. | Angel aprueba la Ficha en su iPhone; los 26 modelos con foto tienen consumo con fuente; guardar, borrar y restaurar deja los mismos conteos; hoja de contacto de fotos revisada; cada foto tiene máscara revisada o conserva su color; cada estado vacío, de error y de final ofrece una siguiente acción y una salida (QA). |
| 1. Viajes automáticos (ensayo) | GPS en segundo plano en una compilación propia; detección por la conexión del carro (CarPlay o Bluetooth), movimiento y GPS. Pospuesto sin fecha: requiere la cuenta de Apple Developer (US$99). | Una semana de manejo normal de Angel: ≥90 % de los viajes detectados, distancia dentro de ±5 % del odómetro y batería medida. |
| 2. Rutas | Bandeja «¿Fue en tu carro?», odómetro estimado con los km del GPS que avanza los avisos por km, resumen semanal con el precio tope de la SNE. | Dos semanas sin anotar km a mano y el aviso por km avanza bien. |
| 3. Prueba privada | TestFlight con 5–8 conductores de Panamá. | ≥4 de 8 abren la app en la semana 3 sin que se lo pidan. Se anota por probador cuántos registros hizo en sus primeros 7 días, para contrastar la hipótesis «3 registros en 7 días anticipan abrir la app en la semana 3» (hipótesis del Tech Lead, no criterio de paso). Antes de invitar a nadie, prueba de desinstalación en un teléfono: guardar copia, borrar la app, reinstalar, importar y comparar los conteos. |
| 4. Notificaciones locales | Resumen del domingo, servicio que toca y papeles del carro (revisado, placa, seguro). Cada aviso nombra un hecho real del carro; nunca «te extrañamos». | Tasa de apertura y de desactivación medida en el grupo. Ningún aviso sale sin un hecho de origen. |
| 5. Suscripción | RevenueCat y una función en la nube para la llave de DeepSeek y el tope de US$0.25. | Compra y restauración de la suscripción en TestFlight. |
| 6. IA como entrada por voz | «Le cambié el aceite, $57» se vuelve un registro; resumen para el mecánico. No es un chat genérico. | ≥80 % de 20 frases reales quedan como registros correctos sin editar. |
| 7. Widgets | Próximo servicio y la semana manejada (`expo-widgets`, compilación propia). | Widget actualizado tras un registro en iPhone y Android. |
| 8. Lanzamiento | Inglés y portugués, revisión legal, analítica y ficha de la tienda. | Ficha aprobada en las dos tiendas. |

**Consumo por versión en la fase 0.** El primer lote cubre los 26 modelos con foto mediante 58 referencias de Canadá, México y Australia. La persona confirma la versión y el mercado y puede cambiar o quitar la selección. Un tramo comprobable entre llenos muestra la medición de su propio carro. La [investigación de fuentes y cobertura](movil/CONSUMO.md) identifica qué se verificó para cada mercado. La aprobación de la Ficha en iPhone sigue pendiente.

**Filtro de hábito honesto (aprobado por Angel el 19 de noviembre de 2026; reglas y comprobación en [DISENO.md](DISENO.md)).** Cuatro criterios cruzan las fases:

| Regla | Dónde se prueba |
|---|---|
| 1. «Combustible» en dos toques con datos confirmados | Desde «Cargar combustible» en Garaje, abrir en un toque y guardar en el segundo si coinciden el monto y los litros mostrados. Registrar abre el formulario en dos toques. Cuando cambian los datos o es la primera carga, se escribe el monto y se guarda. [QA y umbral](movil/README.md#verificación) |
| 2. Todo estado vacío, de error y de final ofrece la siguiente acción y una salida | QA de la fase 0 y de cada fase que agregue pantallas. |
| 3. Cada aviso nombra un hecho real del carro | Fase 4, junto con la tasa de apertura y de desactivación. |
| 4. Prueba de desinstalación y momento de hábito | Fase 3 (TestFlight). La hipótesis de los 3 registros en 7 días se anota ahí. |

No se hace: racha diaria, puntaje de salud del carro, chatbot genérico, comunidad ni lectura de recibos sin evidencia. Tampoco recompensas al azar, listas sin fin ni una salida escondida. Nunca pedir el precio del combustible a mano. Lo pendiente de cada fase vive en la nota del proyecto en el vault de Angel.

**Modelo de datos.** Versión 2 de SQLite en `movil/src/datos/garaje.ts`, con reglas en su encabezado y pruebas en `movil/pruebas/garaje.test.mts`. Las tablas son carros, recordatorios, eventos (una sola línea de tiempo por carro), items (trabajos y piezas), fotos, mensajes de IA y viajes por carro. Odómetro actual, km/L medido, precio por litro y próximo aviso se calculan al leer. El kilometraje que se muestra suma a la última lectura los viajes confirmados del carro (estimado, ver `investigacion-rutas.md`). La migración conserva los viajes ya guardados. El viaje manual queda como función terciaria; el centro de Rutas es el viaje automático.

**IA sin servidor propio.** La llave de DeepSeek no puede ir dentro de la app y el tope por suscriptor necesita contarse fuera del teléfono. Hace falta una función en la nube mínima, sin base de datos, que guarde la llave, verifique la suscripción y lleve el consumo del ciclo. Elegirla antes del paso 3.

**Precio a evaluar.** US$3.99/mes. Con la comisión de 15% de pequeñas empresas y el tope de IA de US$0.25, quedan unos US$3.14 por suscriptor antes de impuestos; US$500/mes requieren unos 160 suscriptores.

## Cómo lo hizo o lo haría Duolingo

Desde el 15 de noviembre de 2026, Duolingo guía solo el comportamiento; el aspecto sigue el look adulto de [DISENO.md](DISENO.md). Las menciones visuales de esta tabla (tipografía redondeada, naranja, relieve) quedan como historia.

| Decisión del ciclo | Referencia y adaptación |
|---|---|
| Acceso y ejemplo | El recorrido de Duolingo muestra qué hacer a continuación. Rutas da una acción clara y una muestra antes de pedir permiso. Aplicar este patrón al permiso es una hipótesis del proyecto. [Pantalla de inicio de Duolingo](https://blog.duolingo.com/new-duolingo-home-screen-design/) |
| Estadísticas y confirmación | Tipografía redondeada, números legibles, naranja de taller, botón con relieve y confirmación verde que dice dónde quedó el viaje. Comprobar que la persona distingue las cifras de ejemplo y del viaje propio. [Rediseño de pestañas](https://blog.duolingo.com/core-tabs-redesign/) |
| Interrupciones | Duolingo comunica el estado y protege lo avanzado cuando hay fallos. Aplicamos ese criterio al tramo parcial, el permiso rechazado y el reintento de guardado. [Recuperación de rachas](https://blog.duolingo.com/protecting-streaks-from-site-issues/) |
| Revisión | Revisar cada función estética o funcional contra esta pregunta. Registrar la fuente, la adaptación y una prueba que se pueda repetir. Comparar éxito y recuperación con los mismos datos de ejemplo. [Bird’s Eye](https://blog.duolingo.com/birds-eye-a-powerful-tool-for-exploring-app-screenshots/) |

## Qué mide este corte

- **Distancia del teléfono y tiempo transcurrido.** Se filtran saltos y ruido con umbrales provisionales. Una interrupción queda marcada como parcial. Las coordenadas se usan en memoria y SQLite guarda el resumen, sin un mapa de posiciones. El borrador vive mientras la app sigue abierta; hay que guardar antes de cerrarla.
- **Velocidad de ubicación.** Se muestra cuando hay una lectura reciente. En el resumen se distingue la máxima registrada. La velocidad de la vía, la ETA y el tráfico requieren otras fuentes. La distancia acumulada de GPS tampoco equivale al odómetro.
- **Combustible.** Al registrar o confirmar un viaje se puede elegir un carro del Garaje. La estimación aplica distancia en km ÷ rendimiento en km/L × precio por litro. El ejemplo ficticio usa 24 km, 12 km/L y $1.10/L para estimar 2 L y $2.20. Si faltan datos reales, la interfaz indica qué falta. El carro, el precio, el rendimiento y sus fuentes quedan guardados con el viaje. [Investigación de ubicación y precios](investigacion-rutas.md)

## Avance al 14 de noviembre de 2026

La app compartida está en `movil/`. Usa Expo 58, React Native 0.88, React 19.3, TypeScript, Router, SQLite, Location y Zod. Se comprobó el grafo con Expo Doctor y Expo Install. La vista de Windows ejecuta la misma interfaz de React Native y usa SQLite en el navegador. La exportación de JS para iOS y Android ya pasó; el GPS y la integración de permisos nativos requieren el dispositivo. La [guía para abrir la app](movil/README.md) lleva al primer ensayo.
