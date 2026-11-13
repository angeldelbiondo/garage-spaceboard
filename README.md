# Garage Spaceboard

Bitácora para aficionados a los carros en Panamá. La hipótesis inicial es que ver qué cambió y qué toca después hará que el dueño registre el siguiente evento real de su carro.

## Probar el boceto

Abre `prototipo/index.html` en un navegador de Windows. También puedes servirlo desde la raíz con `python -m http.server 8765 --bind 127.0.0.1` y abrir `http://127.0.0.1:8765/prototipo/`.

Prueba guardar una carga, filtrar el historial y editar un registro. El prototipo abre con un solo carro ficticio. Usa formularios, diálogo y almacenamiento del navegador. Al abrirlo como archivo, la persistencia depende de cómo el navegador trate los archivos locales. La imagen es un recurso de prueba.

## De la idea al primer iPhone

1. **Contexto y narrativa.** Una nota viva en Obsidian conecta decisiones, evidencia y estado. El repositorio contiene la [investigación de mercado](investigacion-app-carros.md) y lo necesario para reproducir el prototipo.
2. **Descubrimiento y prueba.** Mostrar el boceto y pedir que alguien registre un cambio y lo recupere. Probar la hipótesis de uso con eventos reales antes de ampliar el alcance. [Discovery](https://www.gov.uk/service-manual/agile-delivery/how-the-discovery-phase-works) · [Alpha](https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works)
3. **Primer corte nativo.** React Native + Expo + TypeScript es la recomendación inicial. Comparte lógica e interfaz con Android y permite añadir módulos Swift cuando una capacidad de iOS lo requiera. Flutter también comparte plataformas con Dart. SwiftUI entrega integración directa con iOS y requiere otra implementación de interfaz para Android. [React Native por plataforma](https://reactnative.dev/docs/platform-specific-code) · [Expo Modules](https://docs.expo.dev/modules/overview/) · [Flutter para iOS](https://docs.flutter.dev/platform-integration/ios/setup)
4. **Prueba de dispositivo.** Windows puede mostrar el boceto con ancho de iPhone. La app nativa se verifica en el iPhone con una compilación de EAS y TestFlight, o en un simulador macOS. Los simuladores remotos de Expo requieren acceso al plan compatible. En iPhone se comprobarán teclado, texto grande, VoiceOver, movimiento reducido, guardado y retorno desde segundo plano. [Simulador de iOS](https://docs.expo.dev/workflow/ios-simulator/) · [EAS a TestFlight](https://docs.expo.dev/submit/testflight/) · [Precios Expo](https://expo.dev/pricing)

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
- **Subagentes:** disponibles para encargos independientes como comparar SDKs, recopilar evidencia de mercado o revisar el flujo. El agente que entrega conserva la responsabilidad de comprobar las conclusiones.
