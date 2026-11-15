# Piloto de fotos de referencia

Decisión de Angel: fotografías reales de Wikimedia Commons con licencia abierta. No se usan imágenes de fabricantes ni de sitios comerciales. Las fichas y metadatos consultados se conservan en `seleccion.json`: autor, título, fuente, licencia, URL original y SHA-1 del original. La selección visual es humana; el script no aprueba automáticamente el primer resultado.

La tabla usa los nombres exactos de `src/datos/vehiculos.json`. `Mitsubishi Triton` corresponde al alias L200 y `Geely Binyue` al alias Coolray. No se añaden alias ni modelos al catálogo en este cambio. Una foto representa la familia del modelo; puede variar el año, la versión, el mercado y la pintura.

## Reproducir en PowerShell desde la raíz del repo

Se necesita Python 3.11 o superior compatible con las versiones fijadas. En esta máquina, el lanzador global no podía ejecutar su Python; se extrajo [CPython portable de python-build-standalone](https://github.com/astral-sh/python-build-standalone/releases/tag/20261110) dentro de `test-results/python-fotos/`. No se instaló Python globalmente. El entorno, los originales, las cachés y u2net quedan en `test-results/`, ignorado por Git.

1. Crear el entorno y mantener las instalaciones y cachés dentro del repo:

   ```powershell
   & './test-results/python-fotos/python/python.exe' -m venv test-results/venv-fotos
   New-Item -ItemType Directory -Force test-results/tmp-fotos | Out-Null
   $env:TEMP = (Resolve-Path test-results/tmp-fotos).Path
   $env:TMP = $env:TEMP
   $env:NUMBA_CACHE_DIR = $env:TEMP
   $env:PYTHONIOENCODING = 'utf-8'
   $env:OMP_NUM_THREADS = '4'
   & './test-results/venv-fotos/Scripts/python.exe' -m pip install --cache-dir test-results/pip-cache -r movil/scripts/fotos/requirements.txt
   ```

2. Buscar nuevas candidatas y preparar seis hojas de originales. La [API oficial de Commons](https://commons.wikimedia.org/wiki/Commons:API/MediaWiki) entrega `imageinfo` y `extmetadata`. Solo pasan CC0, dominio público, CC BY y CC BY-SA con URL y versión coherentes. Se descartan imágenes pequeñas, verticales, licencias restringidas y metadatos de restricciones. La calidad, el modelo exacto y el origen se revisan visualmente y en la ficha, sin asumir que aparecer en Commons basta.

   ```powershell
   & './test-results/venv-fotos/Scripts/python.exe' movil/scripts/fotos/piloto.py buscar
   & './test-results/venv-fotos/Scripts/python.exe' movil/scripts/fotos/piloto.py candidatas
   ```

   Las hojas quedan en `test-results/fotos/candidatas-1.jpg` a `candidatas-6.jpg`. Las búsquedas adicionales de este piloto usaron `intitle:Corolla intitle:2024 -intitle:Cross -intitle:GR`, `Hyundai Accent BN7` e `intitle:Changan intitle:CS55 intitle:Plus`. El campo opcional `consulta` permite repetir una consulta específica por modelo. Al cambiar la selección, copiar sus metadatos a `foto`, explicar la decisión en `motivo` y dejar `foto: null` si no hay una aceptable. Los resultados de búsqueda pueden cambiar; los originales seleccionados están fijados por URL y SHA-1.

3. Reproducir los recortes seleccionados sin repetir la búsqueda. [rembg](https://github.com/danielgatis/rembg) usa MIT; [U-2-Net](https://github.com/xuebinqin/U-2-Net/blob/master/LICENSE), Apache 2.0. Son herramientas de preparación; no se agregaron dependencias a la app. El modelo se descarga a `test-results/modelos-fotos/`. El script valida el SHA-1 del original, elimina el fondo con u2net en CPU, recorta al canal alfa, limita a 640 px y comprime WebP con transparencia por debajo de 150,000 bytes. `--solo marca-modelo` permite repetir un recorte.

   ```powershell
   & './test-results/venv-fotos/Scripts/python.exe' movil/scripts/fotos/piloto.py comprobar
   & './test-results/venv-fotos/Scripts/python.exe' movil/scripts/fotos/piloto.py procesar
   & './test-results/venv-fotos/Scripts/python.exe' movil/scripts/fotos/piloto.py generar
   ```

4. Revisar `test-results/fotos-contacto.png`: los 30 lugares del piloto, cada uno en claro y oscuro, con los colores de `tema.ts`. No se rellenan faltantes con fotos malas. Para descartar una foto, poner `foto: null`, explicar por qué, eliminar su WebP y volver a ejecutar `generar`. Esto regenera los créditos, los metadatos y los `require` estáticos que Metro necesita para iOS, Android y web. `expo-image`, ya instalado, muestra el recurso local sin conexión.

## Resultado de la revisión

27 fotos, 1,165,992 bytes (1.11 MiB), entre 26,534 y 75,446 bytes por archivo. Los tres modelos descartados conservan la ilustración:

| Modelo del catálogo | Motivo |
|---|---|
| Hyundai Creta | Dos recortes con restos del carro de al lado y halos en el techo. Alternativas recientes de sitios comerciales excluidas. |
| Hyundai Accent | Dos recortes recientes con restos y bordes sucios en la parte trasera. |
| Mitsubishi Triton (L200) | Dos recortes recientes con otro carro o partes del exhibidor detrás de la cama. |

La foto y el rótulo aparecen después de elegir el modelo, incluso antes de elegir forma cuando falta ese dato. El color elegido tiñe un escenario y su borde; no repinta la foto. El crédito queda fuera de la imagen decorativa. Ante error de carga, el mismo componente muestra la ilustración. La foto personal mantiene su guardado y alternancia con la referencia. No se modificó SQLite ni se migraron registros.

La primera foto del CS35 Plus también se rechazó al ampliarla: incluía parte de otro carro cubierto. Se sustituyó por `File:Changan CS35 Plus 001.jpg`, de Jengtingchen, CC BY-SA 4.0. El paisaje con líneas se conserva para ilustraciones; las fotos tienen su escenario simple y el crédito sobre el fondo uniforme del Garaje, cuyo contraste ya cubre la prueba de tema.

## Referencia de Duolingo y prueba observable

Documentado: el [equipo de Duolingo](https://blog.duolingo.com/core-tabs-redesign/) revisó jerarquía, espaciado y propósito de las ilustraciones para dar coherencia entre pantallas. Adaptación propia, no una técnica atribuida a Duolingo: usar el mismo carro de referencia en alta, confirmación, edición y Garaje; mostrar el resultado de elegir modelo y color de inmediato. Se conserva el recorrido por preguntas. Hipótesis por probar con Angel: reconocer su modelo puede aumentar el sentido de pertenencia; la automatización no mide esa percepción.

Prueba observable: elegir CS35 Plus muestra foto y crédito; cambiar Plata → Azul conserva el mismo recurso y cambia el borde; guardar, editar y recargar conserva el modelo y el color; una foto local que falla y un modelo descartado conservan una ilustración útil; los 27 créditos y sus enlaces están en Acerca de los datos. Las capturas esperan a que el navegador decodifique la imagen.

Los tests de `pruebas/fotos-modelos.test.mts` comprueban nombres exactos, correspondencia entre selección y tabla, separación de marcas/modelos, recursos, atribución y límites de tamaño. `piloto.py generar` valida dimensiones y alfa. Los recorridos de navegador viven en `test-results/qa-alta-carro.cjs` y `test-results/qa-fotos.cjs`, con carpeta de salida y `light|dark`. Metro debe servir este repo en el puerto 8770.

## Verificación de entrega (15 de noviembre de 2026)

| Comando | Salida |
|---|---|
| `npm test` (desde `movil/`) | `tests 21`, `pass 21`, `fail 0` |
| `npm run tipos` (desde `movil/`) | `tsc --noEmit`, salida 0 |
| `piloto.py comprobar` | `Licencias y 30 claves únicas: OK` |
| `piloto.py generar` | `27/30 fotos; 1165992 bytes` |
| `node test-results/qa-alta-carro.cjs test-results/fotos-qa-light light` | Alta, atribución, forma, color sin repintar, edición y persistencia, recuperación, panel, foto propia, dos carros y 320 px: OK |
| Mismo recorrido con `test-results/fotos-qa-dark dark` | OK |
| `node test-results/qa-fotos.cjs test-results/fotos-extra-light light` | Foto decodificada y decorativa, crédito legible, recurso que falla, modelo sin foto y los 27 créditos: OK |
| Mismo recorrido con `test-results/fotos-extra-dark dark` | OK |

Las primeras capturas no esperaban a que la imagen se decodificara: se corrigió la prueba y se activó `loading="eager"` en web. La prueba adicional falló primero con `1 !== 0` porque se anunciaba la imagen decorativa; después pasó con `aria-hidden`, además de `accessible={false}`. No se ocultó ninguna advertencia del navegador para aprobar el recorrido. El SVG usa `aria-hidden` en web y `accessible={false}` en nativo porque `react-native-svg` reenvía ese atributo sin traducir al DOM.

Pendiente en el iPhone de Angel: transparencia y bordes a escala real, rapidez al elegir modelo, VoiceOver (crédito legible e imagen omitida), texto grande, alternancia con su propia foto, modo oscuro y movimiento reducido. Claude revisa la hoja antes de aprobar el piloto. No se hizo commit, push ni publicación. La actualización de la sección 📍 del vault corresponde al Tech Lead en este encargo; el sandbox de esta sesión no permite escribir allí.
