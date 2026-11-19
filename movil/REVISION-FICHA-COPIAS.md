# Ficha adulta y copia del garaje

Base verificada: `62b2a31`. Las correcciones de la Ficha se hicieron antes de implementar las copias. Cambios sin commit ni push; vault intacto. La carpeta `.vscode/` que ya estaba sin seguimiento se conservó.

| Entrega | Resultado comprobado |
|---|---|
| Ficha | Margen lateral de 16 pt, segmentos sin punto inicial, rótulos y cifras alineados a 390/320, acción clara en oscuro, contornos por carrocería y motores agrupados por combustible. |
| Copias | Guardar ZIP con datos y fotos propias, vista previa validada, reemplazar, copia anterior automática y Deshacer persistente tras recargar. |
| Datos | Ida y vuelta de carros, registros, items, avisos, viajes, mensajes IA y fotos; rollback después de DELETE; errores sin modificar datos; migración de copias v1/v2 a esquema 6. |
| Interfaz web | Claro/oscuro, 390/320, vacío, con carro, confirmación, vista previa, cancelar, restaurar, Deshacer y los tres errores. |
| Comprobaciones | `npm test`: 38 pruebas, 38 pasan, 0 fallan. `npm run tipos`: sin errores. `expo install --check` en modo offline: dependencias compatibles. Bundles JS iOS/Android exportados. |

## Parte 0

| Punto | Cambio | Capturas en `test-results/ficha-adulta-2-light/` y `ficha-adulta-2-dark/` |
|---|---|---|
| 1 | El escenario compartido deja al menos 16 pt a cada lado; la referencia usa `contain`. No se reprocesaron fotos. | `antes/1-4-ficha-390.png`, `antes/1-4-ficha-320.png` y sus pares en `despues/`. |
| 2 | Año/carrocería en una línea; motor/combustible, transmisión y tracción son segmentos. El separador se queda unido al segmento anterior. | Las mismas vistas 1–4 contienen el antes/después de este punto. |
| 3 | Rótulos «Kilometraje», «Servicio» y «Este mes»; fila de valores con altura común. Texto grande o cifras largas pasan a columna. | Las mismas vistas 1–4; QA comprueba coordenadas de las tres filas. |
| 4 | Acción plana, radio 12, superficie clara y texto oscuro en oscuro. Contraste texto/botón: **16.86:1 oscuro**, **14.18:1 claro**. | Las mismas vistas 1–4. Prueba de contraste existente ejecutada. |
| 5 | Sedán, hatchback, SUV y pickup con el mismo trazo. Coupé/convertible usan sedán; MPV/familiar, SUV. | `antes/5-pickup-390.png`, `antes/5-pickup-320.png`, sus pares `despues/` y vistas de las otras tres siluetas. |
| 6 | Resumen de combustibles y secciones pequeñas, con Diésel primero. Conserva el aviso de opciones globales y la salida manual; no infiere disponibilidad en Panamá. | `antes/6-motores-390.png`, `antes/6-motores-320.png` y pares `despues/`. |

`qa-ficha-2.cjs` comprueba margen, alineación, ausencia de desborde y etiquetas de las cuatro siluetas. El recorrido completo `qa-ficha.cjs` también pasó en ambos temas: zoom 200 %, avisos, edición, créditos, fotos y recuperación. Su comparación de PNG completo fallaba en claro incluso antes del cambio; ahora compara la geometría exacta de la imagen después de cancelar y conserva ambas capturas para revisión. Se inspeccionaron ambas: mismo encuadre. La placa de la Hilux quedó fuera de esta tanda.

## Formato y protección de los datos

- `datos.json`: formato `garage-spaceboard-copia`, versión 1, `user_version` de SQLite, fecha ISO, seis conteos y filas de todas las tablas. Se incluyen mensajes IA y viajes. Los ajustes exportan la última copia, nunca la ruta local de Deshacer.
- `fotos/<nombre>` contiene solo fotos propias referenciadas por carros o registros, sin duplicar un archivo compartido. Las fotos del catálogo no se exportan. JSON comprimido; fotos sin comprimir.
- Al guardar, fflate produce trozos y se espera cada escritura antes de alimentar más fotos. El ZIP completo no se reúne en un array. El JSON y las filas sí viven en memoria. En nativo se usan `File` y `FileHandle.readBytes/writeBytes` de SDK 58; en web, archivos de OPFS.
- Al leer, se comprueban directorio ZIP32, entradas, tamaños, nombres, duplicados, CRC, formato, esquema, conteos, referencias a fotos, tipos de columnas, fechas reales, restricciones y relaciones SQLite. Las entradas se leen por trozos. La descompresión recibe 1 KiB cada vez para acotar la expansión antes del control de tamaño. fflate no verifica CRC en su lector; por eso se añadió esa comprobación.
- La vista previa solo aparece después de cargar los datos en una base temporal y ejecutar las migraciones existentes. Un esquema más nuevo se rechaza. Se probaron v1 y v2.
- Antes de reemplazar se escribe `documentDirectory/copias/<UUID>/copia-previa.zip`. La generación separada permite conservar el Deshacer anterior si falla la restauración siguiente. Las fotos nuevas reciben nombres nuevos antes de tocar la base. Borrado, inserción y cambio del puntero de Deshacer se confirman en **una transacción SQLite**.
- Si falla antes del commit, se revierte SQLite y se retiran las fotos nuevas. Después del commit la limpieza no convierte un éxito en un mensaje falso de rollback. Deshacer muestra qué reemplazará, incluyendo cualquier registro posterior a la restauración.
- Límites iguales al guardar y leer: ZIP y contenido descomprimido hasta 2 GB, 9,999 fotos, 25 MB por foto y 32 MiB de JSON. Los límites se informan al leer. No se admite ZIP64 ni cifrado.
- La última copia se guarda en `ajustes` de SQLite, migración 6. Las fechas se muestran y el archivo se nombra según la fecha local del dispositivo.

## Dependencias y fuentes

| Dependencia añadida | Licencia | Motivo y costo de integración |
|---|---|---|
| `fflate` 0.8.3 | MIT | ZIP en JavaScript puro, sin módulo nativo ni costo por uso. Streaming en iOS, Android y web. Se reutiliza su compresión y CRC. |
| `expo-sharing` 58.0.23 | MIT | Hoja de compartir del sistema; incluido en Expo Go en iOS/Android. Sin servidor ni configuración nativa adicional para compartir archivos salientes. |
| `expo-document-picker` 58.0.5 | MIT | Selector del sistema, incluido en Expo Go; copia a caché para poder leer el archivo. En web devuelve un File sin base64. |

Instalación mediante Expo CLI (`expo install`); se usó `EXPO_OFFLINE=1` y caché npm dentro del repo después de que el caché global de Expo devolviera EPERM. Versiones contrastadas con el SDK instalado y sus tipos. No se actualizó `expo-file-system` ni se añadieron ajustes de unidades.

API confirmada en [FileSystem SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/), [Sharing SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sharing/), [DocumentPicker SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/) y [fflate](https://github.com/101arrowz/fflate). Compatibilidad, licencia y dependencias se verificaron también en los paquetes instalados.

Patrones adaptados: [Fuelio](https://fuel.io/faq/backup-and-import/) documenta ZIP y reemplazo, y [Duolingo](https://blog.duolingo.com/protecting-streaks-from-site-issues/) documenta comunicar interrupciones y proteger progreso; ambos se consultaron en esta tanda. Day One y Daylio son las referencias examinadas por el Tech Lead y suministradas en el pedido; sus enlaces no se pudieron reabrir en esta sesión. La vista previa y la copia automática para Deshacer son decisiones propias, no funciones atribuidas a esas apps. El look de Tus datos reutiliza `Pantalla`, `Universo`, `Boton` y `Fila`, sin extender allí la Ficha adulta.

## Medición web con 30 fotos

Última ejecución: Chrome 141.0.7390.108 en Windows, Metro temporal 8770. Fixture: 30 JPEG ficticios de ruido de 1600×1200, **1,854,714 bytes por foto**, mismo contenido con nombres distintos. ZIP de aproximadamente **55.65 MB**. Se verificaron los 30 archivos exportados byte por byte. La restauración se midió sobre el garaje de QA con una foto pequeña; su copia anterior automática está incluida.

| Operación de extremo a extremo | Tiempo | Pico heap JS de página | Aumento sobre inicio | Pico backing storage de V8 | Aumento sobre inicio |
|---|---:|---:|---:|---:|---:|
| Leer y preparar vista previa | 2.981 s | 31.21 MiB | 0.85 MiB | 39.38 MiB | 9.44 MiB |
| Reemplazar | 1.906 s | 26.53 MiB | 1.60 MiB | 39.97 MiB | 10.03 MiB |
| Guardar, descargar y comprobar | 1.896 s | 26.91 MiB | 1.88 MiB | 38.99 MiB | 9.06 MiB |

Muestreo CDP `Runtime.getHeapUsage` cada 50 ms, con GC antes/después. Son picos muestreados de la página: **no** incluyen toda la memoria de Chrome, el worker de SQLite ni memoria nativa; no equivalen a una medición en iPhone. Evidencia completa: `test-results/copia-light/medidas-30-fotos.json`. Una ejecución anterior tardó 4.04/1.92/2.30 s: el tiempo depende del equipo y su carga.

La prueba grande encontró y corrigió una descarga cancelada al borrar demasiado pronto el archivo OPFS. La web conserva exportaciones 24 h como mínimo y purga las caducadas antes de otra exportación y al terminar. QA simula cuota agotada por una exportación caducada y confirma que la limpieza permite guardar. Las exportaciones recientes ocupan espacio local adicional durante ese plazo.

## Límites de la confirmación y pendientes

- `Sharing.shareAsync` devuelve `Promise<void>`: no distingue cancelar de completar en iOS. Conforme al pedido, se marca guardada al cerrar sin error. Esto **no** demuestra que la persona conservó el archivo fuera del teléfono.
- En web se inicia la descarga del navegador. No hay confirmación de que la persona guardó el ZIP en un destino definitivo. QA sí espera la descarga y comprueba el archivo descargado; la app no dispone de ese evento de Playwright.
- Pendiente en iPhone: hoja de compartir y cancelación, Archivos/iCloud Drive, selector de copias, VoiceOver real, tamaño de texto, gestos, persistencia al cerrar, interrupción durante escritura y memoria/tiempo con 30 fotos. La restauración entre teléfonos y después de desinstalar requiere prueba en la app distribuida o desarrollo propio; Expo Go no demuestra ese escenario.
- Un cierre forzado entre preparar archivos y confirmar SQLite puede dejar archivos huérfanos. La transacción conserva la base anterior o la nueva y el puntero correspondiente; falta probar las interrupciones reales en el dispositivo. No se añadió un limpiador general de fotos fuera del alcance.
- La validación visual automatizada no constituye aprobación del look adulto por Angel ni validación con personas.

## Archivos tocados

| Grupo | Archivos |
|---|---|
| Ficha | `src/banner-carro.tsx`, `src/app/ficha.tsx`, `src/app/carro.tsx`, `src/tema.ts`, nuevo `src/datos/siluetas-ficha.ts`. |
| Copias | Nuevos `src/datos/copia.ts`, `src/datos/copia-zip.ts`, `src/copias-archivos.ts`, `src/copias-archivos.web.ts`, `src/app/tus-datos.tsx`. |
| Integración | `src/datos/garaje.ts` (ajustes/migraciones), `src/app/(pestanas)/index.tsx` (fila), `src/visual.tsx` (labels y estado accesible de Boton), `package.json`, `package-lock.json`. |
| Pruebas/documentación | Nuevo `pruebas/copia.test.mts`; fixtures históricos actualizados en `pruebas/garaje.test.mts`, `pruebas/encuadre.test.mts`, `pruebas/especificaciones.test.mts`; este informe. |
| QA local, fuera de Git | Nuevos `../test-results/qa-copia.cjs`, `../test-results/qa-ficha-2.cjs`; ajuste de `../test-results/qa-ficha.cjs`; capturas, ZIP ficticios, logs y bundles bajo `../test-results/`. |

Para repetir desde `movil/`: `npm test`, `npm run tipos`. Desde la raíz, con `QA_BASE_URL` apuntando al único Metro disponible: `node test-results/qa-copia.cjs test-results/copia-light light` y su par oscuro. Añadir `QA_MEDIR=1` para generar el fixture grande y medirlo. `qa-ficha-2.cjs` acepta igualmente carpeta y `light|dark`. El servidor temporal se cierra al entregar.

Para el Tech Lead: dos pasadas de revisión adversarial detectaron tipos/fechas inválidos, límites incompatibles y recuperación de cuota web; se aplicaron las correcciones y sus pruebas. La segunda opinión de otro modelo se ofreció y no se ejecutó. Revisa el diff y prueba en iPhone antes de aprobar o publicar. No se hizo commit ni push ni se escribió en el vault.
