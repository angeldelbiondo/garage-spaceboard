# Especificaciones por generación y revisión de la Ficha

Base: `9a31864`. El pedido de Angel prohíbe commit, push y cambios en el vault en esta tanda.

## Resultado y límites

Catálogo terminado, generado el 2026-11-18 (fecha UTC), retomando la caché de las tandas anteriores:

| Medida | Resultado |
|---|---:|
| Entradas procesadas | 3,621/3,621; ninguna pendiente |
| Modelos con motores | 1,215/3,621 (33.6 %) |
| Generaciones con motores | 2,422 |
| Piloto de Panamá | 28/30 (93.3 %); meta ≥80 % cumplida |
| Descargas fallidas o respuestas faltantes en caché | 0 |
| JSON completo antes de dividir | 1,386,473 bytes |
| JSON distribuido | 1,387,508 bytes: índice de 1,187 y 25 fragmentos por marca |
| Fragmento mayor | Toyota: 237,888 bytes |

La [cobertura por las 25 marcas y los 30 modelos del piloto](scripts/vehiculos/specs-cobertura.md) incluye artículos y revisiones. Cobertura significa al menos una generación con motores, no todos los años ni todas las variantes. Quedaron 1,956 búsquedas sin título validado, 261 infoboxes sin motores interpretables o rango de años y 189 artículos no disponibles, redirecciones o modelos distintos descartados. No son 2,406 fallos de descarga ni prueba de que no existan especificaciones.

- Marca, modelo y año seleccionan la generación cuyo rango incluye el año; si se solapan, gana el inicio más reciente. Sin año o fuera del rango se conserva el selector manual, sin atribuirlo a Wikipedia.
- Los motores son tarjetas con litros, combustible, turbo y cilindros cuando constan. Código, hp y kW aparecen solo si se extrajeron del infobox. No se convierten PS ni se consultan las cifras del cuerpo del artículo. Una potencia separada solo se asocia cuando hay un único motor.
- Elegir un motor completa el combustible documentado y permite corregirlo. Las cajas y tracciones de varias opciones tienen su paso; una sola se muestra como dato y se guarda al confirmar el paso Motor. «No aparece el mío» queda fijo al pie, visible sin recorrer todos los motores, y abre la cilindrada y el turbo existentes. Cambiar solo el motor conserva la caja y la tracción elegidas para esa generación.
- Son opciones globales de una generación, no especificaciones confirmadas de Panamá ni combinaciones homologadas de motor, transmisión y tracción. Tampoco se garantiza que cada motor se ofreciera durante todos los años del rango de producción mundial.
- Cambiar de modelo o año limpia la configuración anterior. Editar y cancelar no cambia el carro guardado. Los nuevos campos admiten desconocido (NULL).
- La ficha enlaza la revisión exacta del artículo de su generación; Acerca de los datos atribuye las adaptaciones a Wikipedia (CC BY-SA 4.0). Los artículos de generaciones separadas conservan su URL y revisión propias.

## Fuente, parser y reproducción

`scripts/vehiculos/specs.py` usa los sitelinks enwiki de Wikidata mediante `schema:about` y `schema:isPartOf`; para los nombres sin coincidencia busca los títulos exactos Marca Modelo. Agrupa ocho búsquedas con OR, valida cada resultado y consulta una página a la vez, con 6.5 segundos de pausa por defecto y respeto de Retry-After ante HTTP 429. La caché conserva también qué consulta se usó para cada modelo. Una redirección a otra familia se descarta. Los alias del catálogo no prueban que dos familias compartan motores: no se usan para heredar especificaciones.

Lee infoboxes, incluidas listas y cajas anidadas. Si el artículo principal no cubre las generaciones actuales, sigue sus enlaces `main` de la misma familia. No expande plantillas desconocidas ni tablas de especificaciones. No hereda motores ni cajas de otra generación. Campos no disponibles quedan ausentes o null. Las cuatro cifras de production y model_years forman el rango; «present» deja el fin abierto. Se preservan respuestas originales en `../test-results/specs-cache/` para reproducir sin red.

La revisión encontró que los códigos Mazda B3/B5/B6/B8 y F2/F6/F8 se confundían con configuraciones de cilindros. Se corrigió la lectura: conserva esos códigos y usa I4 cuando la línea lo documenta; sin configuración explícita deja cilindros en null. La prueba de regresión falló antes del ajuste y pasó después. Los códigos solo alfabéticos o formatos no reconocidos pueden seguir sin extraerse: no se completan por conocimiento del modelo.

También se corrigió el recorte de años históricos: 1896–1901 conservaba solo 1901 porque el patrón empezaba en 1900. La prueba comprueba ahora ambos extremos del rango.

Ausencias revisadas en las respuestas originales de la caché:

| Caso | Causa observada |
|---|---|
| Changan CS55 Plus | La revisión 1017976418 es `#REDIRECT [[Changan CS55]]`; se descarta, sin heredar motores del CS55. |
| Mitsubishi Montero Sport | La búsqueda no devuelve un título validado con ese nombre; no se heredan datos de otra familia o alias. |
| Chery Tiggo | La revisión 1379279316 no contiene un infobox de modelo; una página de gama no basta para ofrecer motores. |
| Chery Fulwin T9L | La revisión 1379516914 trae `engine` y `motor` vacíos. |
| Chery Tiggo 9L | La revisión 1377984354 trae producción, sin motor en el infobox. |

Estos casos no prueban que los modelos carezcan de motores: prueban que esta fuente y este extractor no aportan opciones utilizables. Los formatos omitidos, las tablas fuera del infobox y los códigos no reconocidos quedan como límites del parser.

Dependencia de desarrollo: `mwparserfromhell==0.7.2`, MIT, fijada en `scripts/vehiculos/requirements-specs.txt` e instalada solo en el venv de fotos. No añade librerías al teléfono ni cambia compatibilidad iOS/Android. La biblioteca interpreta wikitext anidado; escribir un parser completo de plantillas habría duplicado ese trabajo. Referencias: [uso oficial de mwparserfromhell](https://mwparserfromhell.readthedocs.io/en/latest/usage.html), [MediaWiki action=parse](https://www.mediawiki.org/wiki/API:Parsing_wikitext).

Desde `movil/`, en PowerShell:

```powershell
../test-results/venv-fotos/Scripts/python.exe -m pip install -r scripts/vehiculos/requirements-specs.txt
../test-results/venv-fotos/Scripts/python.exe scripts/vehiculos/specs.py
../test-results/venv-fotos/Scripts/python.exe scripts/vehiculos/specs.py --offline
../test-results/venv-fotos/Scripts/python.exe -m unittest discover -s pruebas -p specs_test.py
npm test
npm run tipos
```

`--fixtures` guarda el wikitext y la revisión de Hilux, CS35 Plus y Sportage en `pruebas/fixtures/`. Las pruebas locales usan esos archivos sin red. El informe regenerado [specs-cobertura.md](scripts/vehiculos/specs-cobertura.md) contiene las 25 marcas, los 30 del piloto y todos los descartes. Si el JSON pasa de 600,000 bytes se divide por marca; el cargador generado ejecuta el require de la marca consultada (no requiere red).

Los datos adaptados, incluidas las fixtures, conservan CC BY-SA 4.0. Los enlaces con `oldid` permiten consultar la fuente y su historial de autores. Esta atribución corresponde al conjunto de especificaciones, no cambia las licencias de las otras fuentes del catálogo.

## SQLite v5

Agrega `carros.transmision` y `carros.traccion` con CHECK de valores cerrados o NULL. La caja conserva tipo y número de velocidades con claves como `manual-6`, `automatica-6`, `dct-7`, `cvt` o `e-cvt`. Los tipos admiten velocidades de 1 a 12; una cantidad ausente no se inventa. Tracción: `delantera`, `trasera`, `4x4`, `awd`. El motor conserva el formato anterior, por ejemplo `2.4 L turbo`. No se cambia ni elimina el historial.

El formato pedido guarda litros y turbo, sin un identificador de la variante del catálogo: código, cilindros y potencia se consultan en las opciones y no se persisten como características individuales. En eléctricos `motor` sigue siendo NULL y la ficha identifica «Eléctrico» a partir del combustible elegido.

## Correcciones visuales y referencia

Se examinó el [rediseño de pestañas de Duolingo](https://blog.duolingo.com/core-tabs-redesign/): documenta el refinamiento de jerarquía, espacios y continuidad. Aquí guía el comportamiento: una decisión por paso, salida manual visible y conservar datos al corregir. La composición de banner plano, carro protagonista, hoja limpia y tarjetas suaves viene del pedido concreto de esta tanda. Que esta adaptación se perciba premium sigue siendo una hipótesis.

Al retomar el 16 de noviembre se conservaron los cambios parciales del working tree. Este corte termina las siete correcciones de la revisión; el look adulto completo descrito en `../DISENO.md` sigue pendiente de aprobación en iPhone. No se editaron `../AGENTS.md`, `../DISENO.md` ni `../PLAN-INICIO.md`.

- Banner sin foto propia: azul plano de Garaje, sin velo; sombra elíptica más amplia dentro del banner. El azul de Garaje en oscuro se oscurece para mantener el título blanco legible. Los botones sobre el banner conservan fondo claro y tinta oscura en ambos modos. Solo la foto propia usa velo.
- Contraste medido del título blanco sobre el banner plano: **5.47:1 en claro y 7.56:1 en oscuro**. `tema.test.mts` exige al menos 4.5:1 y conserva la prueba sobre la foto más clara.
- Ficha: cifras o «—», acciones cortas secundarias, tarjetas de igual altura, sin párrafo de relleno. La distancia o días para servicio se muestran completos, con unidad en el texto secundario. Las cifras largas reducen su tamaño o pasan las tarjetas a una columna; el QA comprueba 18,250 y 190,000 km sin cortar el texto. Características con la misma alineación; los faltantes muestran Agregar y chevron en tinta de Garaje.
- Encuadre: siete botones de icono en una fila, con etiquetas accesibles y área de 44 px. A 320 px la fila permite desplazamiento horizontal. Guardar es principal; Cancelar es texto.
- Mi garaje: bento teñido por universo, cifra con su tinta y nombre alineado con el título. Se reutilizan cálculos y controles de la app.
- El rótulo cortado «referencia del modelo» estaba incluido en la imagen ficticia del QA anterior, tomada de todo el bloque con créditos. La fixture visual ahora captura solo `foto-referencia`; el editor no agrega ese rótulo ni modifica fotos para borrar texto.

## Evidencia

Archivos alcanzados:

| Área | Archivos en `movil/` |
|---|---|
| Catálogo reproducible | `scripts/vehiculos/specs.py`, `requirements-specs.txt`, `specs-cobertura.md`; `src/datos/especificaciones.json`, `especificaciones-carga.ts` y fragmentos por marca si supera 600 KB |
| Contrato de datos | `src/datos/vehiculos.ts`, `garaje.ts`, `bitacora.ts` |
| Alta y atribución | `src/app/carro.tsx`, `acerca-datos.tsx` |
| Ficha y garaje | `src/app/ficha.tsx`, `encuadre.tsx`, `(pestanas)/index.tsx`, `src/banner-carro.tsx`, `carro-ilustrado.tsx`, `tema.ts` |
| Pruebas | `pruebas/especificaciones.test.mts`, `specs_test.py`, `bitacora.test.mts`, `garaje.test.mts`, `encuadre.test.mts`, `tema.test.mts`; fixtures `.wiki` y `.json` de Hilux, CS35 Plus y Sportage |
| Documentación y herramientas | `README.md`, `ESPECIFICACIONES.md`, `.gitignore` (excluye `__pycache__/`) |

Fuera de `movil/`: los dos scripts locales de QA pedidos en `test-results/` y `preparar-cache-specs.py`, helper temporal para reutilizar las consultas de la primera revisión del recolector, siempre sin red. No se cambian dependencias de ejecución de la app.

Los recorridos locales viven en `../test-results/qa-alta-carro.cjs` y `qa-ficha.cjs` (ignorados por Git). Ambos aceptan `<carpeta> light|dark`. El primero usa Hilux 2020, motor 2.4 diésel turbo, manual de 6 velocidades y 4x4; también comprueba combustible editable, conservar caja/tracción al editar motor, salida manual, un segundo carro sin año y un CS35 Plus cuya tracción única se guarda automáticamente. El segundo comprueba ficha, valores guardados, foto propia, cancelación, persistencia, fallo de copia y recuperación, reemplazo, limpieza y 320 px. Copia las capturas de `QA_ANTES` para comparar el antes y el después con la misma Hilux 2024 y los mismos 18,250 km; el después añade los nuevos campos.

```powershell
$env:QA_BASE_URL='http://localhost:8770'
$env:QA_ANTES='../test-results/specs-antes-light'
node ../test-results/qa-alta-carro.cjs ../test-results/specs-cierre-alta-light light
node ../test-results/qa-alta-carro.cjs ../test-results/specs-cierre-alta-dark dark
node ../test-results/qa-ficha.cjs ../test-results/specs-cierre-ficha-light light
$env:QA_ANTES='../test-results/specs-antes-dark'
node ../test-results/qa-ficha.cjs ../test-results/specs-cierre-ficha-dark dark
```

Se repitieron los cuatro recorridos contra el catálogo completo con un único Metro temporal en 8770: todos pasaron. Node: 28 pruebas, 28 aprobadas, 0 fallidas; TypeScript: salida 0; Python: 7 pruebas, OK. La reproducción con `--offline` produjo los mismos 27 archivos (26 JSON y el cargador), comparados por SHA-256, sin respuestas faltantes en caché. Metro quedó cerrado y se comprobó que no hubiera listeners en 8081, 8766, 8770 ni 8771.

El catálogo completo expuso un error de la prueba de títulos: eliminaba `(C7)` de `Chevrolet Corvette (C7)` antes de compararlo con `Chevrolet Corvette C7`. Se conserva ahora el identificador de generación para la coincidencia exacta, igual que en el extractor; los modelos que ya especifican una generación no pueden aceptar un artículo genérico. Se verificaron todas las URL del conjunto con esa regla.

Las capturas previas viven en `../test-results/specs-antes-light/` y `specs-antes-dark/`; el QA copia cada captura previa junto a su resultado con el sufijo `-antes`. Comparaciones: [claro antes](../test-results/specs-cierre-ficha-light/2-ficha-arriba-antes.png), [claro después](../test-results/specs-cierre-ficha-light/2-ficha-arriba.png), [oscuro antes](../test-results/specs-cierre-ficha-dark/2-ficha-arriba-antes.png), [oscuro después](../test-results/specs-cierre-ficha-dark/2-ficha-arriba.png). Paso de motor: [claro](../test-results/specs-cierre-alta-light/4-motor.png) y [oscuro](../test-results/specs-cierre-alta-dark/4-motor.png).

Comparación visual revisada en claro y oscuro con la misma Hilux 2024 y 18,250 km: desaparecieron la franja marina y el velo sobre la foto de referencia; el carro queda sobre azul plano con sombra de piso. Las tarjetas tienen la misma altura y muestran «—» para datos ausentes; sin el párrafo de relleno se ven Marca y Modelo antes de desplazarse. Características conserva una fila por dato, incluidos transmisión y tracción. Encuadre muestra los siete iconos en una fila, sin el crédito incrustado de la fixture anterior.

Autocrítica: se acerca a la composición pedida (banner plano, carro protagonista y hoja limpia), pero conserva letra redondeada, títulos muy gruesos, pastillas y botones con relieve. Esos elementos aún dan una sensación de plantilla lúdica y no cumplen por sí solos la dirección adulta de Tesla, My Porsche o Flighty. No se declara aprobado el acabado premium ni se amplía este pedido al rediseño completo.

Pendiente en iPhone: VoiceOver, texto grande, gestos, permisos, cámara, háptico, áreas seguras y percepción del acabado. Una prueba de navegador no demuestra esas interacciones.
