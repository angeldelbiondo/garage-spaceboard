# Rutas, ubicación y estimaciones

Consulta del 14 de noviembre de 2026. Alcance: preparar una primera ruta iniciada explícitamente, en primer plano, con demostración local y estimaciones identificadas. Esta investigación no instala servicios ni demuestra precisión, continuidad o batería en un teléfono. Complementa [DISENO.md](DISENO.md) y [herramientas-moviles.md](herramientas-moviles.md).

## Qué permiten las plataformas

| Fuente primaria | Hecho verificado | Consecuencia para el producto |
|---|---|---|
| [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/) | `watchPositionAsync` entrega actualizaciones solo en primer plano. El segundo plano usa `startLocationUpdatesAsync`, una tarea declarada con TaskManager y configuración nativa. iOS necesita una compilación de desarrollo para segundo plano; Expo Go no basta. El permiso de primer plano corresponde a When In Use y el de segundo plano a Always en esta integración. | Empezar con un viaje explícito. Pedir ubicación cuando la persona toque Iniciar; solicitar segundo plano posteriormente solo para una función que realmente lo necesite. Verificar la integración con el SDK instalado antes de implementarla. |
| [Apple Core Location](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background) | iOS suspende normalmente aplicaciones tras pasar a segundo plano y puede encolar actualizaciones. La configuración nativa específica permite sesiones de actividad en segundo plano; el sistema requiere recrear la sesión de servicio cuando corresponda al relanzar. | Una aplicación nativa configurada y una pestaña web no ofrecen las mismas garantías. Mostrar la condición del registro y conservar lo adquirido; no presentar una interrupción como una ruta completa. |
| [Android, límites de segundo plano](https://developer.android.com/develop/sensors-and-location/location/background) | Desde Android 8, una aplicación ordinaria en segundo plano recibe ubicación solo unas pocas veces por hora para conservar batería. | No interpretar este modo como un GPS continuo. Un servicio de ubicación en primer plano y su notificación constituyen otra configuración que exige verificación nativa, no una capacidad implícita del navegador. |
| [Android, permisos de segundo plano](https://developer.android.com/develop/sensors-and-location/location/permissions/background) | En Android 11+, permitir todo el tiempo se concede desde Ajustes. La explicación debe permitir rechazar y seguir usando la app. Si la persona concede solo precisión aproximada, esa limitación también afecta al segundo plano. | No bloquear el historial ni la muestra por rechazar ubicación. Conservar una salida manual. Evitar insistencias automáticas o presentar ubicación aproximada como precisa. |
| [W3C Geolocation, borrador de recomendación candidata del 5 de noviembre de 2026](https://www.w3.org/TR/2026/CRD-geolocation-20261105/) | La API requiere un contexto seguro y consentimiento. El procedimiento espera si el documento está oculto; las actualizaciones pueden limitarse. Expone coordenadas, incertidumbre, marca temporal y velocidad horizontal en m/s. La API no garantiza una posición real exacta. | El boceto web debe advertir que necesita permanecer visible. No prometer continuidad con pantalla bloqueada. Distinguir permiso denegado, posición no disponible y tiempo agotado mediante mensajes propios, no volcar errores técnicos. |

**Terminación y batería.** Cerrar la app detiene este seguimiento. En Android, el efecto de quitar la app de recientes depende del fabricante. El segundo plano requiere verificar qué sucede al relanzar, y las excepciones de geocercas no garantizan una ruta continua. La precisión y la frecuencia afectan el consumo de energía. La batería se medirá en el teléfono. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

La documentación Expo también se contrastó mediante Context7 con `/expo/expo/expo_58.0.22`. Esa consulta verifica documentación, no la presencia de la dependencia en este repo.

## Distancia, combustible y dinero

**Fuente oficial.** La Secretaría Nacional de Energía publica precios máximos por localidad y tipo de combustible en la Gaceta Oficial, expresados en **balboas por litro**. La [publicación 30650 A, resolución indexada del 11 de noviembre de 2026](https://www.gacetaoficial.gob.pa/storage/gacetas/2026/11/30650_A/106357.pdf) corresponde al periodo 13–27 de noviembre. El índice del buscador mostró tabla y vigencia; la descarga directa del PDF falló en esta consulta. Por tanto, no se transcriben ni precargan sus cifras como verificadas visualmente.

Un precio máximo de referencia no demuestra lo pagado en una estación. Para estimar, preferir el precio indicado por la persona o el recibo, guardando unidad, origen y fecha. Una referencia oficial futura debe conservar también localidad, combustible y vigencia; no sustituir silenciosamente una referencia vencida.

**Cálculo propuesto, no medición de combustible:**

- Si el rendimiento está en km/L: litros estimados = distancia en km ÷ rendimiento.
- Si el consumo está en L/100 km: litros estimados = distancia × consumo ÷ 100.
- Costo estimado = litros estimados × precio por litro.
- Ejemplo ficticio: 24 km ÷ 12 km/L × 1.10 por litro = 2 L y 2.20 de costo estimado. No es un precio vigente ni una especificación de un carro.

El resultado hereda incertidumbre de distancia, rendimiento y precio. Si falta un dato, usar «Falta rendimiento» o «Falta precio», sin convertirlo en cero. Aceptar solo números finitos y positivos para los parámetros; una distancia válida de cero es posible. No deducir consumo exacto de velocidad, tiempo o GPS. El recorrido acumulado entre muestras es una aproximación: saltos de posición, ruido estando detenido e interrupciones requieren tratamiento y pruebas.

## Cuatro cifras distintas

| Dato | Origen y presentación |
|---|---|
| Velocidad del dispositivo | El campo `speed` de ubicación está en m/s; multiplicar por 3.6 para km/h. Si falta o es inválido, mostrar «Sin lectura». Etiquetarlo como lectura de ubicación, no como velocidad certificada del carro. La muestra local debe decir «Simulación». [Expo](https://docs.expo.dev/versions/latest/sdk/location/) |
| Velocidad calculada | Distancia entre posiciones ÷ tiempo es una estimación sobre ese intervalo. No es intercambiable con la velocidad instantánea ni con la máxima registrada. Esta distinción es matemática y de diseño. |
| Tráfico y tiempo restante | Requieren destino, ruta y un proveedor que modele condiciones. Google documenta opciones con tráfico histórico/actual que afectan ruta y duración estimada; algunas opciones tienen facturación superior. No se obtienen únicamente de GPS o de distancia ÷ velocidad actual. [Google Routes](https://developers.google.com/maps/documentation/routes/traffic-opt) |
| Límite de la vía | Es información de un segmento vial, no la velocidad del dispositivo. Google advierte que sus límites pueden estar incompletos o desactualizados y que su servicio requiere licencia de Asset Tracking. No inferirlo del ritmo del carro ni prometer cobertura de Panamá sin verificarla. [Google Roads](https://developers.google.com/maps/documentation/roads/speed-limits) |

## Hipótesis de experiencia y pruebas pendientes

**Hipótesis:** explicar el valor justo antes del permiso reduce dudas. El recorrido propuesto es ver la muestra sin permiso, elegir iniciar una ruta propia, entender qué se captura y durante cuánto tiempo, autorizar y ver una confirmación del estado. Es una propuesta para este producto; no se atribuye un aumento de conversión a Duolingo ni a otra app.

Antes de confiar en una ruta real, probar permiso temporal/denegado/revocado, precisión aproximada, ausencia de señal, muestras antiguas, saltos, pausa y regreso, bloqueo de pantalla, cierre y reapertura, cambio de aplicación y fallo al guardar. Medir batería en el dispositivo durante un recorrido controlado con registro iniciado antes de conducir. Comparar distancia con una referencia conocida; no confundir una prueba simulada con calibración física. El costo debe conservar sus supuestos y la recuperación no debe duplicar viajes.

**Resultado del corte inicial.** Expo Location 58.0.22 queda instalado para iOS y Android. La vista de Windows usa la API de geolocalización del navegador para poder verificar inicio, pérdida temporal de señal y liberación del observador. Playwright inyectó muestras ficticias y comprobó que el historial identifica el origen GPS y conserva la distancia aunque falte la velocidad. Las coordenadas se procesan localmente y el historial conserva el resumen. El [plan de inicio](PLAN-INICIO.md) define el siguiente ensayo físico.

Esta nota no selecciona proveedor de mapas, tráfico o límites, no autoriza suscripciones y no verifica geolocalización real. La muestra local valida comprensión e interacción; el seguimiento continuo necesita otra prueba nativa.
