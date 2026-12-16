# Ficha adulta y encuadre

Base comprobada: b098274. Pantalla patrón en revisión con Angel; ninguna otra pantalla adopta este look hasta su aprobación en iPhone. Esta tanda no hace commit, push ni escribe en el vault.

## Decisiones y alcance

| Parte | Resultado |
|---|---|
| Héroe | Fondo neutro continuo, foto grande, sombra de piso suave, sin banner teñido ni velo. Nombre, marca/modelo si el apodo difiere y datos reales de año, forma, motor, combustible, transmisión y tracción; se omiten los ausentes. |
| Sin foto del modelo | Contorno lateral original de una sola tinta. Es genérico: no pretende representar la carrocería o el modelo exactos. |
| Foto propia | BannerCarro conserva el encuadre existente. Ficha y editor usan el mismo escenario: min(244, ancho × 0.58) pt; a 390 px mide 226.2 pt. Título fuera de la foto. |
| Tres cifras | Una fila sin tarjetas a 320 y 390 px con los datos de prueba. Números tabulares semibold, unidad/signo pequeños, rótulos grises e iconos de línea de 16 pt. Ausencia = «—» y acción debajo; cero conocido = «0». |
| Texto grande | Sin truncamiento. Con fontScale > 1.3, ancho útil < 240 pt o cifras excepcionalmente largas, pasan a columna. Zoom web 200 % comprobado; el contenido permite scroll. |
| Te toca | Una fila con proximoVencimiento de datos/panel.ts, el cálculo de Mi garaje. Estado real por km/fecha, vencido o lectura faltante. Sin avisos abre el formulario existente. |
| Características | Valor a la derecha y chevron al editor existente. Motor, transmisión y tracción conservados. Consumo estimado = 100 / kmLitroEstimado en L/100 km; almacenamiento intacto. Fuente enlazada a la revisión exacta de Wikipedia. |
| Registros y Registrar | Variante sobrio solo desde Ficha. Tres eventos con tipo, fecha, lectura y monto disponibles. Registrar conserva sus cinco opciones y movimiento reducido; aquí es grafito, radio 12, sin vidrio, relieve ni pastilla. |
| Fotos y crédito | Galería, cámara nativa, ajuste y retorno a la referencia conservados. «Créditos de la foto» abre Acerca de los datos con autor, licencia, modificación y fuente de esa foto. La entrada normal desde el alta mantiene su presentación. |

Texto nuevo con Text nativo sin fontFamily, pesos 400/500/600; estilos globales intactos. expo-symbols ya estaba instalado (~58.0.5, MIT): SF Symbols en iOS y Lucide existente directamente en Android/web. Sin dependencias nuevas. [Expo Symbols](https://docs.expo.dev/versions/latest/sdk/symbols/).

Volver/Editar conservan sus etiquetas y áreas mínimas de 44 × 44 pt. La barra de pestañas no cambia. Las capturas de Mi garaje con los mismos datos son idénticas byte por byte antes/después en ambos temas.

## Referencias y criterio

Tesla (objeto sobre el fondo y filas), My Porsche (cifra y unidad), Flighty (datos densos con estado real) y Copilot Money (neutros claros y números tabulares): observaciones suministradas en el pedido del Tech Lead, sobre fichas del App Store examinadas el 2026-11-15. No se afirma haber instalado ni probado esas apps en esta tanda. No se sortearon estilos porque Angel ya aprobó una dirección concreta.

[Duolingo, rediseño de pestañas](https://blog.duolingo.com/core-tabs-redesign/) documenta consistencia, jerarquía, pruebas en teléfonos y equilibrio entre claridad y simplicidad. Aquí se adapta «Te toca», una sola próxima acción. Que inspire confianza o justifique US$3.99/mes sigue siendo una hipótesis por validar con personas; el QA no mide esa percepción.

## Tokens y contraste

Grupo nuevo tonos.ficha: nueve tokens por tema. Los colores de universo se reutilizan solo en iconos pequeños. Pares calculados en pruebas/tema.test.mts con umbral 4.5:1.

| Token o par | Claro | Oscuro | Contraste claro / oscuro |
|---|---|---|---|
| fondo | #FAFAFA | #101112 | — |
| texto / fondo | #202124 | #F1F2F3 | 15.42 / 16.86 |
| secundario, rotulo, silueta / fondo | #626469 | #A3A6AC | 5.67 / 7.75 |
| accion | #292B2F | #34363B | — |
| sobreAccion / accion | #FFFFFF | #F1F2F3 | 14.18 / 10.79 |
| linea, decorativa | #DDDEE0 | #303236 | Sin texto encima |
| sombra, decorativa | #000000 | #000000 | Sin texto encima |
| icono Garaje / fondo | Existente | Existente | 6.47 / 9.89 |
| icono Rutas / fondo | Existente | Existente | 5.85 / 11.64 |
| icono Recordatorios / fondo | Existente | Existente | 6.24 / 13.56 |
| icono IA / fondo | Existente | Existente | 6.71 / 9.45 |
| error / fondo | Existente | Existente | 6.05 / 7.80 |

## Persistencia y recuperación

No agrega migraciones a SQLite (entonces en la versión 5) ni los datos de especificaciones. La selección sigue temporal hasta Guardar; Cancelar conserva lo anterior y no escribe archivos. Guardar conserva la foto completa, copia la nueva antes de cambiar la referencia y limpia la anterior después. Los errores de copia y limpieza conservan sus salidas de recuperación. Gestos existentes de Gesture Handler/Reanimated y siete botones para ajustar sin gestos.

## Archivos alcanzados

- src/app/ficha.tsx, src/banner-carro.tsx, src/app/encuadre.tsx: presentación y escenario compartido.
- src/ficha-ui.tsx: texto del sistema, iconos, filas y botones exclusivos del patrón en revisión.
- src/evento-fila.tsx, src/registrar.tsx: variantes optativas, sin cambiar la presentación predeterminada.
- src/app/acerca-datos.tsx: entrada contextual al crédito individual.
- src/tema.ts, pruebas/tema.test.mts: tokens y contraste.
- README.md y este documento: un solo Metro y decisiones verificables.
- QA local en ../test-results/: qa-ficha.cjs, qa-alta-carro.cjs y revisar-recortes.cjs; ignorados por Git, igual que las capturas.

## Verificación reproducible

Usar el Metro de Angel en 8081. Si no responde, uno temporal en 8770 y cerrarlo al terminar. Esta tanda usó el temporal porque 8081 no respondió. Los scripts predeterminan 8081 y aceptan QA_BASE_URL.

    cd movil
    npm test
    npm run tipos
    $env:QA_BASE_URL="http://localhost:8081"
    node ../test-results/qa-ficha.cjs ../test-results/ficha-adulta-dark/despues dark
    node ../test-results/qa-ficha.cjs ../test-results/ficha-adulta-light/despues light
    node ../test-results/qa-alta-carro.cjs ../test-results/ficha-adulta-dark/alta dark
    node ../test-results/qa-alta-carro.cjs ../test-results/ficha-adulta-light/alta light

Resultado: 29/29 tests, TypeScript sin errores y ambos recorridos en ambos temas. Chrome headless, factor de píxel 2, 390 × 844 y 320 × 700 CSS px. Ficha: movimiento reducido, zoom web 200 %, tres cifras de igual altura, números completos, próximo aviso, gasto $57.00, créditos, contorno sin modelo, ausencia frente a cero, editor, cancelar, recarga, reemplazo, eliminación y fallo de copia con reintento. Alta: especificaciones, edición, servicio y recuperación.

Medición a 390 px en ambos temas, sin scroll, Hilux 2024 y 18,250 km: cifras y=349.19–481.19; Te toca y=481.19–595.19; primera fila y=643.19–691.19; pie y=772. El script exige que los tres bloques terminen antes del pie y guarda posiciones-390.json. A 320 exige igual altura y ausencia de desborde. Con texto grande se permite scroll.

Capturas comparables con el mismo carro y datos en ../test-results/ficha-adulta-light/antes y despues, y ../test-results/ficha-adulta-dark/antes y despues. Incluyen arriba, scroll, 320, zoom 200 %, foto propia, editor y recuperación. Las posteriores agregan tres cifras conocidas y contorno; la comparación básica conserva el fixture de las anteriores.

## Autocrítica y pendiente

La jerarquía se acerca al patrón Tesla/Porsche/Copilot: carro protagonista y datos sin apariencia de premios. No equivale a su acabado: las fotos tienen perspectivas, iluminación y resolución dispares; falta comprobar SF Symbols, áreas seguras y lectura en iPhone. Las filas son deliberadamente estándar y el contorno es genérico.

En la Ficha ya no veo tarjetas pastel, tipografía redondeada, relieve ni mascota. Formularios, alta y Mi garaje siguen con el look anterior por el límite de esta tanda; al abrirlos se nota el salto. Sigue pendiente la aprobación de Angel y la validación con personas.

Se inspeccionaron los 26 recortes en tres hojas sobre #101112: recortes-1.png, recortes-2.png y recortes-3.png. Se aprecia un filo claro fino en algunos bordes, por ejemplo techo/paila de Hilux y techo de Vitara; no un halo ancho uniforme. A esta escala no se distingue del todo contaminación del recorte y brillo real. Propuesta para otra tanda: comparar máscara y original, corregir solo el borde contaminado y revisar a 1×/2× sobre ambos fondos. No se reprocesó ninguna foto.

Pendiente físico: aprobación de Angel, VoiceOver, texto dinámico de iOS, SF Symbols, galería/cámara/permisos, pellizco/arrastre, háptico, áreas seguras y Reduce motion real. El consumo convertido conserva la fórmula y los valores, pero el catálogo no aporta un estimado en las altas usadas para QA; esa fila no se ejercitó en pantalla. Las pruebas web no sustituyen estas comprobaciones.
