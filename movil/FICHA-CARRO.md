# Ficha del carro y encuadre

Pedido: tocar el carro en Mi garaje para consultar su ficha, editarlo, registrar y usar una foto propia sin recortarla. Base: `e4f0c02`. Sin commit, push ni escritura en el vault por instrucción de Angel.

## Decisiones

- Banner azul del universo Garaje, foto o carro recortado sin marco, sombra elíptica y hoja de lectura superpuesta. La foto del modelo conserva créditos; no representa necesariamente el año, versión o pintura elegidos.
- Se contrastó el acceso previo (dos enlaces debajo del carro) con la ficha pedida usando Toyota Hilux 2024 y 18,250 km ficticios. Agregar queda junto a Mi garaje; Editar queda en la ficha. Las tarjetas reutilizan los cálculos de `datos/panel.ts` y el historial comparte `EventoFila`.
- Registrar reutiliza el menú existente: recibe el carro de la ficha y una variante de ancho. No se cambia el carro activo para registrar desde una ficha.
- Se conserva el selector y almacenamiento existentes. La selección nueva pasa al encuadre como recurso temporal; solo Guardar copia el archivo y actualiza SQLite. Cancelar conserva lo anterior. Se borra la foto anterior después de guardar la nueva referencia. Si falla la limpieza se muestra el estado parcial y se permite reintentar.
- SQLite v4 agrega `foto_encuadre` con `CHECK json_valid` o null; la aplicación valida escala 1–4 y coordenadas -1..1. A escala 1 la foto está centrada. A otras escalas cada eje se convierte al recorrido disponible de la foto en cover. El archivo guardado nunca se recorta.
- La ficha y el editor usan `BannerCarro`, con el mismo tamaño, título y degradado. La zona del texto tiene un velo de 80 % del token del tema; se prueba el contraste contra el peor caso de una foto blanca, también en oscuro. El azul oscuro/claro conserva el color del universo.
- Los gestos modifican valores compartidos de Reanimated en el hilo de interfaz. Los botones permiten acercar, alejar, mover y restablecer sin gestos. El rebote del garaje respeta movimiento reducido.
- El tema nativo se declara automático; el plugin de ImagePicker deja textos de permisos en español para compilaciones propias y desactiva el permiso de micrófono.
- La barra de estado usa texto claro sobre el banner y cambia con el tema al desplazarse a la hoja, para mantener lectura en ambos fondos. La comprobación de sus insets y aspecto corresponde al iPhone.

## Referencia examinada

[Rediseño de pestañas de Duolingo](https://blog.duolingo.com/core-tabs-redesign/): documenta cuatro alternativas de composición y el refinamiento de jerarquía, espacios e ilustraciones con propósito. Aquí se adapta la jerarquía consistente al carro protagonista, sus datos y una acción principal. La pantalla Lesson Details descrita por Angel determina la composición del banner y la hoja; no se atribuye a Duolingo. Que esta adaptación facilite la tarea y se perciba premium es una hipótesis que requiere observar personas.

## Dependencias

Instaladas con `expo install`, usando las versiones incluidas en SDK 58 porque la caché global no admite escritura desde el sandbox:

| Dependencia | Versión | Motivo |
|---|---|---|
| react-native-gesture-handler | ~3.3.0 | Arrastrar y pellizcar simultáneamente; raíz `GestureHandlerRootView`. |
| react-native-reanimated | 4.7.1 | Actualizar el encuadre en vivo sin pasar cada gesto por React. |
| react-native-worklets | 0.13.0 | Requisito de Reanimated 4. |

Las tres tienen licencia MIT y soporte iOS/Android; Expo las incluye en Expo Go. Ya figuraban como dependencias transitivas: se fijan como dependencias directas compatibles. `babel-preset-expo` configura el plugin, sin Babel personalizado. Fuentes: [Expo Gesture Handler](https://docs.expo.dev/versions/latest/sdk/gesture-handler/), [Expo Reanimated](https://docs.expo.dev/versions/latest/sdk/reanimated/), [Expo ImagePicker](https://docs.expo.dev/versions/latest/sdk/imagepicker/). Se reutilizan expo-image, expo-image-picker, expo-file-system, expo-haptics y react-native-svg.

## Archivos alcanzados

- Interfaz: `src/app/ficha.tsx`, `src/app/encuadre.tsx`, `src/banner-carro.tsx`, `src/evento-fila.tsx`, `src/app/(pestanas)/index.tsx`, `src/app/_layout.tsx`, `src/app/carro.tsx`, `src/carro-ilustrado.tsx`, `src/garaje-graficos.tsx`, `src/registrar.tsx`, `src/tema.ts`.
- Datos/fotos: `src/datos/encuadre.ts`, `src/datos/garaje.ts`, `src/datos/bitacora.ts`, `src/fotos.ts`, `src/fotos.web.ts`.
- Configuración y documentación: `app.json`, `package.json`, `package-lock.json`, `README.md`, este archivo.
- Pruebas: `pruebas/encuadre.test.mts`, `pruebas/garaje.test.mts`, `pruebas/bitacora.test.mts`, `pruebas/tema.test.mts`; `../test-results/qa-ficha.cjs` y actualización de `qa-alta-carro.cjs` (ignorados por Git, como los recorridos previos).

## Verificación

Los scripts aceptan carpeta de salida y `light|dark`. Predeterminan `http://localhost:8770`; `QA_BASE_URL` permite repetirlos contra otro Metro. El servidor previo en 8770 respondió a `/status` pero sus páginas agotaron 60 segundos; el sandbox negó detener su proceso. Se verificó la interfaz con un Metro nuevo en 8771. No se cambiaron permisos ni configuración del sandbox.

`npm run tipos` terminó con código 0 y `npm test` pasó 24/24: migración v3→v4, persistencia, validación de encuadre, límites sin bordes vacíos y contraste sobre la foto más clara. `expo install --check`, en modo offline por la restricción de caché, informó `Dependencies are up to date`.

`qa-alta-carro.cjs` pasó en claro y oscuro, con los accesos actualizados. `qa-ficha.cjs` comprueba Hilux con foto del modelo, abrir/cerrar ficha, tres tarjetas, Registrar, elegir foto, guardar/cancelar, persistencia tras recarga, reemplazo y limpieza, fallo de copia con recuperación, foto no disponible y 320 px. Capturas en `../test-results/ficha-light/` y `../test-results/ficha-dark/`.

Una ejecución oscura se quedó en la carga de SQLite durante una recarga mientras se exportaban paquetes nativos. La repetición sin esa exportación concurrente pasó; la causa no está determinada. El recorrido anterior de alta pasó en ambos temas. Se generaron paquetes JS/Hermes de iOS y Android; esto no es una compilación instalada en un teléfono.

`npm audit --omit=dev` señaló el aviso moderado de `minimatch` (GHSA-g3hv-75wg-m249), propagado a paquetes de Expo. Ese paquete no cambió en el diff; no se actualizaron dependencias ajenas al pedido ni se ejecutó `audit fix --force`.

Pendiente en iPhone: pellizco y arrastre con dedos reales, háptico, galería/cámara y sus permisos, Ajustes, VoiceOver, texto grande, movimiento reducido, área segura y acabado. Una exportación nativa comprueba el empaquetado; no demuestra estas interacciones.
