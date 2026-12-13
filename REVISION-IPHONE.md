# Revisión final en el iPhone (miércoles 16 de diciembre de 2026)

Es el último paso del sprint, el único con una persona. Lleva unos 20 minutos. Todo lo anterior ya está probado en la web (Chrome a 390 y 320 px, claro y oscuro) y en el emulador Android con Expo Go 58. Lo que solo prueba el iPhone está marcado con 📱.

## 1. Abrir la app
1. En la PC, desde `movil/`, ejecuta `npx expo start --port 8081`. Si no estás en el mismo Wi-Fi, agrega `--tunnel`.
2. En el iPhone, abre Expo Go 58.0.5 y escanea el QR con la Cámara.
3. El engranaje gris que flota arriba a la derecha es de Expo Go, no de la app.

## 2. Recorrido (hazlo como si fuera tu carro)
| # | Haz esto | Debería pasar |
|---|---|---|
| 1 | Mira **Mi garaje** sin carro | Silueta gris del carro, «Aquí empieza su historia» y un botón negro para agregar |
| 2 | Agrega tu carro: marca, modelo, año, motor y km de hoy | Una pregunta por pantalla, con una barra de avance |
| 3 | En Mi garaje, toca **Cargar combustible**, escribe el monto y guarda | «¡Registro guardado!»; la carga aparece en la línea de tiempo |
| 4 | Vuelve a **Cargar combustible** el mismo día | Franja ámbar: «Esta carga ya está anotada hoy…», con Hoy y Ayer para elegir |
| 5 | **Registrar → Mantenimiento**: toca «+ Cambio de aceite» | Una sola casilla «¿Cuánto pagaste?». Con dos trabajos aparece el costo de cada uno |
| 6 | Toca la foto del carro → **Ficha** → «Compartir hoja de vida» | Se abre el menú de compartir con el texto para WhatsApp |
| 7 | **Recordatorios → Crear recordatorio** (por ejemplo, «Renovar la placa» con fecha) | Aparece en la lista y Mi garaje dice «Te toca…» |
| 8 | 📱 En Recordatorios, toca **Activar avisos** y acepta el permiso | La tarjeta muestra antes el aviso real que llegaría y después dice «Avisos activos» |
| 9 | **Rutas → Registrar con GPS** (unos minutos manejando) o «Registrar a mano» | Distancia, tiempo y costo estimado en el resumen semanal |
| 10 | **IA → Resumen para tu mecánico** | Comparte la hoja de vida; IA no se queda vacía |
| 11 | **Tus datos → Guardar una copia** en Archivos o iCloud Drive | Se crea el archivo de copia |
| 12 | 📱 Cambia el iPhone a modo oscuro y repasa 2 o 3 pantallas | Todo se lee, sin manchas de color |

## 3. Qué mirar (lo que la web no prueba)
- 📱 La letra del sistema (San Francisco) y si algo se corta o se parte en dos líneas.
- 📱 El alcance con el pulgar: Registrar abajo a la derecha y la barra de pestañas (Liquid Glass en iOS 26).
- 📱 El aviso real: llega a las 9:00 a. m. el día que toca. En Expo Go dice «Expo Go»; con una compilación propia dirá «Garage Spaceboard».
- 📱 La sensación general: ¿se lee como un instrumento serio o todavía como un juego?

## 4. Cómo dar feedback
Captura de pantalla y una frase: «en [pantalla], esperaba [esto] y vi [aquello]». Con eso basta.

## 5. Decisiones que quedan para ti
- ¿Apruebas el look adulto en toda la app? Si no te gusta algo, se cambia en un solo lugar (`movil/src/visual.tsx` y `tema.ts`).
- ¿La pestaña IA se queda con el resumen para el mecánico o se oculta hasta la fase 7?
- ¿Subo a GitHub los commits locales (push)?
- Precio y nicho: siguen las decisiones D1 a D3 del vault.

## 6. Límites conocidos
- El GPS solo mide con la app abierta; el segundo plano necesita una compilación propia (US$99 de Apple, en pausa).
- La copia automática por iCloud no está verificada en un iPhone.
- El asistente de IA no existe todavía; la pestaña no simula respuestas.
