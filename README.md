# Garage Spaceboard

Bitácora para aficionados a los carros en Panamá. La hipótesis inicial es que ver qué cambió y qué toca después hará que el dueño registre el siguiente evento real de su carro.

El primer corte móvil ya está en [movil/](movil/README.md). Abre [Rutas en Windows](http://localhost:8766/rutas) con Metro iniciado. El [plan de inicio](PLAN-INICIO.md) organiza la prueba en iPhone, la bitácora, el seguimiento con pantalla bloqueada y los resúmenes de hábitos.

## Probar el boceto

Abre `prototipo/index.html` en un navegador de Windows. También puedes servirlo desde la raíz con `python -m http.server 8765 --bind 127.0.0.1` y abrir `http://127.0.0.1:8765/prototipo/`.

Puedes empezar un historial vacío o probar una carga guiada de ejemplo. La demostración queda separada de tus registros y totales. Al volver, el navegador abre tu garaje si pudo guardar la visita. Añade `?inicio` a la dirección para repetir la bienvenida. El prototipo usa almacenamiento local del navegador; si borras sus datos, puedes perder el historial. Si lo abres como archivo, la persistencia depende del navegador.

La barra inferior contiene **Garaje, Rutas, Recordatorios e IA**, en ese orden. **Registrar**, compacto a la derecha y encima de la barra, abre Viaje, Kilometraje / odómetro, Recordatorio, Reparación y Combustible. Los cinco tipos se guardan localmente y se pueden editar. El historial se abre desde Garaje; los viajes también aparecen en Rutas y los recordatorios tienen su propia lista por fecha. Las fechas futuras de recordatorios no cuentan como actividad realizada ni alteran el odómetro. Rutas admite un nombre de recorrido manual; GPS, notificaciones y respuestas de IA están pendientes y se indican en pantalla.

La bienvenida usa una ilustración propia y Nunito, distribuida con su [licencia OFL](prototipo/nunito-OFL.txt). La secuencia se inspira en el recorrido guiado y la confirmación de Duolingo. Separa la primera acción de los detalles que se pueden añadir después. [Duolingo en Behind the Design](https://developer.apple.com/news/?id=jhkvppla) · [Guía de incorporación de Apple](https://developer.apple.com/design/human-interface-guidelines/onboarding) · [Estudio de Tuch y colegas sobre complejidad visual](https://research.google/pubs/the-role-of-visual-complexity-and-prototypicality-regarding-first-impression-of-websites-working-towards-understanding-aesthetic-judgments/)

La dirección actual usa naranja, blanco y grafito, con verde para confirmar. La [investigación de color y uso con una mano](investigacion-color-ergonomia.md) documenta la evidencia y la prueba pendiente en iPhone.

La [guía de diseño del proyecto](DISENO.md) reúne los patrones que se reutilizan, el método de revisión visual y las herramientas candidatas.

El [stack móvil revisado](herramientas-moviles.md#stack-revisado-al-13-de-noviembre-de-2026) explica la selección técnica. El primer corte se instaló en movil y falta comprobarlo en el iPhone.

## De la idea al primer iPhone

1. **Contexto y narrativa.** Una nota viva en Obsidian conecta decisiones, evidencia y estado. El repositorio contiene la [investigación de mercado](investigacion-app-carros.md) y lo necesario para reproducir el prototipo.
2. **Descubrimiento y prueba.** Mostrar el boceto y pedir que alguien registre un cambio y lo recupere. Probar la hipótesis de uso con eventos reales antes de ampliar el alcance. [Discovery](https://www.gov.uk/service-manual/agile-delivery/how-the-discovery-phase-works) · [Alpha](https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works)
3. **Primer corte nativo.** React Native + Expo + TypeScript es la recomendación inicial. Comparte lógica e interfaz con Android y permite añadir módulos Swift cuando una capacidad de iOS lo requiera. Flutter también comparte plataformas con Dart. SwiftUI entrega integración directa con iOS y requiere otra implementación de interfaz para Android. [React Native por plataforma](https://reactnative.dev/docs/platform-specific-code) · [Expo Modules](https://docs.expo.dev/modules/overview/) · [Flutter para iOS](https://docs.flutter.dev/platform-integration/ios/setup)
4. **Prueba de dispositivo.** Probar primero Expo Go compatible con el SDK en el iPhone. Usar EAS para una compilación de desarrollo firmada y TestFlight al distribuir la beta. Para Android, repetir el flujo en el emulador local. En iPhone se comprobarán teclado, texto grande, VoiceOver, movimiento reducido y persistencia tras cerrar. El [flujo móvil con agentes](herramientas-moviles.md) incluye herramientas, verificación, costos y alternativas.

| Necesidad | Primera opción |
|---|---|
| Navegación, datos y avisos | Expo Router, expo-sqlite y expo-notifications al pasar a móvil. Reutilizar los componentes accesibles de React Native y sus controles de plataforma. |
| Fotos y OCR | Expo ImagePicker para adjuntar. Apple Vision o ML Kit cuando una prueba de recibos confirme ahorro de tiempo. |
| Kilometraje | Odómetro manual con origen de la lectura. Expo Location solo si se valida un caso separado de localidad o viaje. |
| Asistencia y respaldo | Probar primero un resumen del historial. Evaluar un backend y cuenta opcional si se valida el uso recurrente. |
| Edición visual | Diseño frontend, ImageGen para recursos de prueba, y revisión de navegador. |

## Herramientas de trabajo

- **Hooks:** Codex tiene `SessionStart`, `UserPromptSubmit` y `Stop`. Claude Code también tiene esos eventos configurados. Ambos usan el relevo existente para identificar el proyecto por `repos:` y cargar su estado. El registro detallado vive en el vault local.
- **Skills:** Obsidian Second Brain para contexto, Research y Marketing Research para evidencia, Frontend Design para la interfaz, ImageGen para imágenes de ejemplo y Verification Before Completion para cierre. Webapp Testing orienta la comprobación de navegador.
- **MCP y conectores:** Context7 está disponible para documentación de bibliotecas. El conector de GitHub y el navegador sirven para leer y gestionar el repositorio según acceso. La sesión de GitHub en navegador permitió crear el repo. GitHub CLI requiere una sesión válida para el push.
- **MCP del producto:** `movil/mcp/garaje-mcp.mts` expone una copia del garaje a cualquier asistente MCP, en solo lectura y sin API propia ([movil/MCP.md](movil/MCP.md)).
- **Subagentes:** disponibles para encargos independientes como comparar SDKs, recopilar evidencia de mercado o revisar el flujo. El agente que entrega conserva la responsabilidad de comprobar las conclusiones.
