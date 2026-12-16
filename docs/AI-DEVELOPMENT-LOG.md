# AI Development Log: Garage Spaceboard

Registro de cómo se construyó la app con agentes de IA: quién decidió, quién programó, qué se verificó y qué falló. Es el AI Development Log de la entrega del curso (Tópicos Especiales II, UTP, 16 de diciembre de 2026).

Los commits no llevan firma de IA por regla del director del proyecto (Angel). La autoría se documenta aquí, en la sección 4.

## Cifras verificadas al 2026-12-14

| Dato | Valor | Fuente |
| --- | --- | --- |
| Commits en ramas locales | 68, del 2026-11-13 al 2026-12-14 | `git log --branches` |
| Pruebas unitarias | 158 pasan, 0 fallan (16 dic 2026) | `npm test` en `movil/` |
| Recorridos Playwright (QA) | 10 | [movil/qa/todo.cjs](../movil/qa/todo.cjs) |
| Esquema SQLite | versión 7 (7 migraciones) | [movil/src/datos/garaje.ts](../movil/src/datos/garaje.ts) |
| Herramientas MCP | 6 | [movil/mcp/garaje-mcp.mts](../movil/mcp/garaje-mcp.mts) |
| Tope de avisos de lint | 41 | [movil/package.json](../movil/package.json) |

## 1. Equipo y roles

| Rol | Quién | Qué hace | Evidencia |
| --- | --- | --- | --- |
| Director humano | Angel | Decide el producto, prueba en iPhone y aprueba cada bloque. El 2026-12-09 autorizó al líder a decidir sin preguntar, pero reservó para sí lo que sale del repo (push, publicar, cuentas). | Libros de avance de `.emprender/` (ver sección 6) |
| Tech Lead | Claude Code (Opus, según el encargo) | Especifica con briefs, revisa cada diff, corre la verificación, decide qué aceptar de los críticos y hace los commits locales por bloque. | Commits `docs(agents)` y `merge --no-ff` a main |
| Developer, primera etapa | Codex | Commits de la primera etapa. El registro de relevo lo muestra del 2026-11-13 al 2026-12-03. | Sección 4 |
| Mano de obra | Subagentes Haiku con brief | Implementan tareas acotadas con código exacto en el brief. | Libros: «T10 despachada (haiku)» |
| Críticos | Subagentes Haiku de solo lectura | Califican con rúbrica (spec, robustez, honestidad, simplicidad, pruebas) y prueban mutaciones. | Libros de los bloques b4 y mcp-garaje |

### Herramientas

| Herramienta | Uso en el proyecto | Estado |
| --- | --- | --- |
| Context7 | Documentación de SDK. [AGENTS.md](../AGENTS.md) la prescribe. | Uso concreto no registrado en los libros |
| Playwright 1.65.1 | Recorridos de QA contra Metro en `movil/qa/`. | Usado: `npm run qa` 10/10 |
| Hooks del entorno (relevo, canario, guardia) | Hooks del entorno del director, fuera del repo. El registro de relevo alimenta la sección 4. | Activos en el entorno |
| Hook de git del repo | [.githooks/pre-commit](../.githooks/pre-commit): corre `tipos` y `lint` de `movil/`. | Activo tras `git config core.hooksPath .githooks` |
| Skill emprender | Orquesta el ciclo con subagentes y registra decisiones en `.emprender/`. | Usada en los bloques de diciembre |
| Skill ponytail | Revisión de sobreingeniería. | Disponible; sin uso registrado en los libros |

## 2. Método

```mermaid
flowchart LR
  A[Construir con brief o en linea] --> B[Senal determinista]
  B -->|falla| A
  B -->|pasa| C[Critico de solo lectura]
  C --> D[Corregir: aceptar o descartar con razon]
  D --> B
  D -->|aceptado| E[Commit local del bloque y merge a main]
```

- **Señal determinista:** `npm run tipos` (TypeScript), `npm run lint` (tope de 7 avisos), `npm test` (158 pruebas) y `npm run qa` (10 recorridos contra Metro). Un subagente que dice «terminé» no cuenta: la salida se acepta solo si pasa el chequeo.
- **Crítico:** subagente de solo lectura con rúbrica. En el bloque mcp-garaje aplicó mutaciones al código para comprobar que las pruebas fallaran.
- **Tope de subagentes:** 3 por tarea, contando implementador, crítico y rondas nuevas (libro b2).
- **Libros de avance:** cada bloque tiene `plan.md`, `progreso.md` y los briefs y reportes de tarea en `.emprender/`. Esos archivos no están en GitHub (ver sección 6).
- **Ramas:** cada bloque se cierra con commits locales y `merge --no-ff` a main, según [AGENTS.md](../AGENTS.md).

## 3. Bitácora cronológica

Antes del 2026-12-09 no hay libros de avance en `.emprender/`. Esas filas salen de `git log --date=short` y del registro de relevo, y por eso no traen verificación ni fallos registrados. Los conteos de commits y agente salen de la tabla de la sección 4.

| Fecha | Commits (agente probable) | Qué se pidió | Qué se verificó | Qué falló y cómo se corrigió |
| --- | --- | --- | --- | --- |
| 2026-11-13 | 1 (codex) | Bitácora visual inicial del garaje. | Sin libro. | Sin registro de fallos. |
| 2026-11-14 | 6 (claude 5, codex 1) | App móvil de rutas, identidad visual, alcance del lanzamiento y tope de IA. | Sin libro. | Sin registro de fallos. |
| 2026-11-15 | 13 (claude) | Mi garaje v2 con carro ilustrado, tema claro y oscuro, colores por universo, fotos reales de 26 modelos y publicación en la rama preview. | Sin libro. | Sin registro de fallos. |
| 2026-11-17 | 3 (claude 2, codex 1) | Investigación de membresía iOS; motores y transmisión desde Wikipedia; ficha con look adulto como pantalla patrón. | Sin libro. | Sin registro de fallos. |
| 2026-11-18 | 2 (claude) | Márgenes y contraste de la ficha; guardar y restaurar una copia del garaje. | Sin libro. | Sin registro de fallos. |
| 2026-11-19 | 2 (codex) | ESLint con límites de capas, CI y pre-commit en `movil/`; filtro de hábito honesto en DISENO. | Sin libro. | Sin registro de fallos. |
| 2026-11-28 | 4 (codex) | Consumo por versión, fotos de referencia, copias con ZIP protegido y simulación de colores. | Sin libro. | Sin registro de fallos. |
| 2026-11-29 | 2 (codex) | Rutas conserva el carro y las fuentes de combustible; registro más rápido de cargas repetidas. | Sin libro. | Sin registro de fallos. |
| 2026-11-30 | 2 (claude) | Resumen semanal de viajes por carro confirmado; kilometraje estimado con viajes confirmados. | Sin libro. | Sin registro de fallos. |
| 2026-12-03 | 1 (codex) | Documentación de la entrega universitaria. | Sin libro. | Sin registro de fallos. |
| 2026-12-09 | 9 (claude) | Bloque 2 (historial): km estimado, precio anterior y hoja de vida compartible. Bloque servicio-avisos: avisos solo con hechos del carro. Angel dio el GO para decidir sin preguntar. | Base de 77 pruebas; QA de historial y servicio estimado; revisión de cada tarea. Del crítico se aceptaron 3 hallazgos, se descartaron 2 falsos (fecha futura y fuente Wikipedia) y se difirió 1. | Falso verde del QA con Metro en CI=1: Metro no recargaba. Se reinició sin CI=1 y el QA mide ahora la misma línea en el DOM. |
| 2026-12-11 | 10 (claude) | Bloque 3 (confianza) y bloque 4 (acompañamiento): textos sin jerga, costo por km, atajo de combustible, aviso de carga repetida y avisos locales con permiso. | Prueba de uso simulada con 3 personas: ronda 1 con 4 ok, 8 dudas y 3 no; ronda 2 con 2, 11 y 2. Con n=3 el cambio es ruido, así que se tomaron los hallazgos puntuales. 80 pruebas. | Regresión parcial: carga-rápida y rutas-semanal fallaron después del commit (ver sección 5). El aviso de duplicado era texto plano; se pasó a franja ámbar. El canal nativo de Android daba un error nativo; se agregó un canal de respaldo. |
| 2026-12-13 | 10 (claude) | Sprint: look adulto en todas las pantallas; crítico de la app completa; pendientes del crítico y de ANTES DE TRABAJAR. | Regresión completa de QA en verde; 84 pruebas en el sprint y 85 en la tanda de pendientes; `npm run qa` 10/10. | Commit 8e260ef antes de correr toda la regresión: falló pinturas (segunda vez). Se propuso correr `npm run qa` completo antes de cualquier commit de interfaz; los commits 69f7f39 y 63f6a53 lo dejaron como regresión completa. |
| 2026-12-14 | 3 (claude) | Servidor MCP de solo lectura del garaje (rama feat/mcp-garaje, commit c37ddc1) y documentación del flujo de ramas. | 112 de 112 pruebas; 27 de 27 con TZ=UTC; `npm run qa` 10/10 con Metro limpio; demo stdio real. | Fecha UTC en el servidor (ver sección 5). Crítico con 5 hallazgos importantes; el implementador hizo 8 arreglos en la ronda 2. |

## 4. Autoría de commits

Tabla generada por [entregables/universidad/autoria-commits.py](../entregables/universidad/autoria-commits.py), salida del 2026-12-14. Para regenerarla, desde la raíz del repo: `python entregables/universidad/autoria-commits.py`.

### Método

1. Lee el registro de relevo local (fuera del repo) y toma las entradas con `repo = garage-spaceboard`: 72, todas con commit.
2. Las ordena por `t`, que está en UTC.
3. Cada entrada atribuye a su agente los commits de `git rev-list <commit_anterior>..<commit>`. La primera entrada solo atribuye su propio commit.
4. Un commit ya atribuido no cambia de agente.
5. Lo que ninguna entrada cubre queda como «sin registro (Angel o agente sin hook)».
6. El campo `msg` no se lee ni se imprime. Solo se usa la biblioteca estándar de Python.

Prueba del script: en un repo sintético con cuatro commits y un registro de prueba, el commit anterior al primer registro quedó sin registro; el rango fue al agente de la entrada que lo cierra; la entrada repetida no cambió nada; otro repo se ignoró; y el `msg` de prueba no apareció en la salida.

### Límites (leer antes de citar la tabla)

- Es una heurística por sesión. No prueba quién escribió cada línea.
- «Ningún commit sin registro» no significa que todo lo hizo un agente. El primer registro cae en el commit raíz de la rama (`6ff2788`), así que cualquier commit a mano entre dos sesiones cae en la sesión siguiente.
- Codex no tiene entradas después del 2026-12-03. Eso no prueba que dejó de trabajar; puede faltar el hook.
- El campo `commit` del registro es el HEAD al momento de reportar, no el commit de la sesión. Por eso las entradas repetidas no suman nada.
- Dos entradas del mismo segundo (por ejemplo `e1b4b5a`, claude y codex) se resuelven con el orden del archivo.
- La columna de fecha es la fecha de autor en git, en la zona del commit. El registro guarda UTC.

### Tabla

| Commit | Fecha | Asunto | Autor probable |
| --- | --- | --- | --- |
| `6ff2788` | 2026-11-13 | feat: iniciar bitacora visual del garaje | codex |
| `e1b4b5a` | 2026-11-14 | feat: agregar app movil de rutas y nueva identidad visual | claude |
| `9d24906` | 2026-11-14 | docs: documentar preview movil en Windows y iPhone | codex |
| `572d9bf` | 2026-11-14 | docs: definir alcance del lanzamiento publico | claude |
| `b73eacc` | 2026-11-14 | docs: fijar tope de IA y agregar mascota al alcance | claude |
| `62e8615` | 2026-11-14 | feat: agregar modelo de datos del garaje v2 | claude |
| `f1e7ae8` | 2026-11-14 | feat: agregar garaje, registrar y recordatorios | claude |
| `b218bf2` | 2026-11-15 | feat: menu elastico de registrar y alta de carro por marca y modelo | claude |
| `18dc6fa` | 2026-11-15 | fix: menu de registrar mas rapido, con velo oscuro y opciones del mismo ancho | claude |
| `cd72a1d` | 2026-11-15 | test: probar barra nativa de pestanas con Registrar flotante | claude |
| `e480ab0` | 2026-11-15 | fix: Registrar flota solo sobre la barra nativa | claude |
| `f575e8b` | 2026-11-15 | feat: tema claro y oscuro automatico con colores por funcion | claude |
| `5495908` | 2026-11-15 | feat: color por universo en garaje, rutas, recordatorios e ia | claude |
| `fdc7183` | 2026-11-15 | feat: color de universo en formularios, vidrio en registrar e ilustraciones 3d | claude |
| `1944769` | 2026-11-15 | feat: publicar con eas update en la rama preview | claude |
| `1933e03` | 2026-11-15 | docs: especificar mi garaje v2 con carro ilustrado y catalogo combinado | claude |
| `a99d50c` | 2026-11-15 | feat: mi garaje v2 con carro ilustrado, color, panel y catalogo combinado | claude |
| `e4f0c02` | 2026-11-15 | feat: fotos reales de 26 modelos con fondo recortado | claude |
| `9a31864` | 2026-11-15 | feat: ficha del carro con banner y encuadre de foto propia | claude |
| `58af4fa` | 2026-11-15 | docs: plan por fases, look adulto, medidas de Panama y un solo Metro | claude |
| `86623a0` | 2026-11-17 | docs: investigar membresia iOS para el garaje | codex |
| `b098274` | 2026-11-17 | feat: motores, transmision y traccion reales por generacion desde Wikipedia | claude |
| `62b2a31` | 2026-11-17 | feat: ficha del carro con look adulto como pantalla patron | claude |
| `cfff736` | 2026-11-18 | fix: margenes, alineacion, contraste y silueta por carroceria en la ficha | claude |
| `3b45ed6` | 2026-11-18 | feat: guardar y restaurar una copia del garaje | claude |
| `db14900` | 2026-11-19 | feat: eslint con limites de capas, ci y pre-commit en movil | codex |
| `f4eabdf` | 2026-11-19 | docs: filtro de habito honesto en DISENO, AGENTS y PLAN-INICIO | codex |
| `b2c7326` | 2026-11-28 | feat: mostrar consumo por version y cargas del carro | codex |
| `17f891f` | 2026-11-28 | feat(garaje): amplia las fotos de referencia y sus creditos | codex |
| `62d3ee2` | 2026-11-28 | fix(copias): protege el ZIP original y permite volver a compartirlo | codex |
| `ae81b53` | 2026-11-28 | feat(garaje): simula once colores en tres fotos de referencia | codex |
| `262697e` | 2026-11-29 | feat(rutas): conserva el carro y las fuentes de combustible del viaje | codex |
| `4b16015` | 2026-11-29 | feat(garaje): agiliza el registro de cargas repetidas | codex |
| `92e93c7` | 2026-11-30 | feat(rutas): resume la semana de viajes por carro confirmado | claude |
| `242dafc` | 2026-11-30 | feat(garaje): estima el kilometraje con viajes confirmados del carro | claude |
| `b43390c` | 2026-12-03 | docs: prepara entrega universitaria de Garage Spaceboard | codex |
| `185f485` | 2026-12-09 | fix(garaje): marca como estimado el servicio vencido solo por km de viajes | claude |
| `c75a818` | 2026-12-09 | fix(garaje): la ficha muestra el mismo km estimado que mi garaje | claude |
| `4f57e15` | 2026-12-09 | feat(avisos): decide que avisar y cuando solo con hechos del carro | claude |
| `73b5548` | 2026-12-09 | docs(movil): no arrancar el Metro de QA con CI=1 | claude |
| `9180b15` | 2026-12-09 | fix(recordatorios): usa el km estimado en la lista y en el detalle del servicio | claude |
| `8dbab7a` | 2026-12-09 | feat(garaje): muestra cuanto pagaste la ultima vez por el mismo trabajo | claude |
| `cbb1e1f` | 2026-12-09 | feat(garaje): comparte la hoja de vida del carro para el mecanico o un comprador | claude |
| `e878962` | 2026-12-09 | fix(recordatorios): dice tocaba cuando la meta ya paso | claude |
| `97ef196` | 2026-12-09 | docs(movil): describe hoja de vida, precio anterior y km estimado | claude |
| `4ebc761` | 2026-12-11 | test(qa): recorrido visual completo para pruebas de uso | claude |
| `75b6cbe` | 2026-12-11 | fix(garaje): precio anterior con el total del servicio y nota de ilustracion solo sin foto | claude |
| `90b0fe4` | 2026-12-11 | fix(garaje): la lectura del tablero manda sobre el km estimado | claude |
| `9c3f1a4` | 2026-12-11 | feat(garaje): muestra cuanto cuesta cada km en combustible | claude |
| `0a4ce4d` | 2026-12-11 | fix(garaje): textos sin jerga en copia, ficha, hoja de vida y alta de carro | claude |
| `5402ee9` | 2026-12-11 | feat(garaje): atajo de combustible con hoy o ayer, aviso de carga repetida y un solo monto con un trabajo | claude |
| `8f6c42d` | 2026-12-11 | feat(rutas): las cifras sin estimar explican por que y piden solo el dato que falta | claude |
| `55ac360` | 2026-12-11 | feat(avisos): id estable por hecho y plan de hora para programar avisos | claude |
| `829f9ca` | 2026-12-11 | feat(avisos): avisos locales en el telefono con permiso pedido mostrando el aviso real | claude |
| `136c07e` | 2026-12-11 | fix(garaje): una accion principal con el atajo y el dia en la vista previa del aviso | claude |
| `bc6234b` | 2026-12-13 | feat(diseno): look adulto en todas las pantallas desde las piezas compartidas | claude |
| `e58f7a8` | 2026-12-13 | feat(diseno): controles, Registrar y pesos de letra con el look adulto | claude |
| `1e3d1c4` | 2026-12-13 | feat(diseno): Mi garaje, Recordatorios y Rutas con cifras y filas como la Ficha | claude |
| `49371b6` | 2026-12-13 | feat(ia): la pestana IA ofrece el resumen para el mecanico mientras llega el asistente | claude |
| `8e260ef` | 2026-12-13 | fix(diseno): hallazgos del critico de la app completa | claude |
| `81f15bb` | 2026-12-13 | docs(diseno): look adulto global y guion de revision en el iPhone | claude |
| `69f7f39` | 2026-12-13 | test(qa): npm run qa corre la regresion visual completa | claude |
| `63f6a53` | 2026-12-13 | fix(qa): npm run qa no pasa el tema a copias | claude |
| `6afc056` | 2026-12-13 | feat(garaje): siglas de marca que distinguen en el alta de carro | claude |
| `09b1643` | 2026-12-13 | fix(diseno): pendientes del critico del sprint | claude |
| `c37ddc1` | 2026-12-14 | feat(mcp): servidor MCP de solo lectura para consultar el garaje desde un asistente | claude |
| `4e45acb` | 2026-12-14 | merge: rama feat/mcp-garaje (servidor MCP del garaje) | claude |
| `9b13edc` | 2026-12-14 | docs(agents): cada bloque en rama local con merge --no-ff a main | claude |

| Autor probable | Commits |
| --- | ---: |
| claude | 56 |
| codex | 12 |

Total: 68 commits en las ramas locales.

## 5. Errores reales y lecciones

### Errores y correcciones

| # | Qué falló | Cómo se corrigió | Fuente |
| --- | --- | --- | --- |
| 1 | Regresión parcial: se hizo commit antes de correr toda la regresión QA, dos veces. La primera vez (bloque 4) fallaron carga-rápida y rutas-semanal después del commit de T11 y T13. La segunda (sprint) falló pinturas tras el commit 8e260ef. | Se corre `npm run qa` completo (10 recorridos) antes del commit de cualquier cambio de interfaz. Los commits 69f7f39 y 63f6a53 dejaron `npm run qa` como regresión completa. | Libros b4 y sprint |
| 2 | Verde falso del QA: con Metro en CI=1 no se recargaba el código, así que el QA pasaba sin probar el cambio. | Se reinicia Metro sin CI=1 (lección en el commit 73b5548). El QA mide la misma línea en el DOM. El libro no describe cómo se notó. | Libro servicio-avisos |
| 3 | Fecha UTC en el servidor MCP: la prueba dependía de la zona horaria. El crítico lo marcó como importante. | Se fija la zona America/Panama en la prueba y se verifica con TZ=UTC (27 de 27). | Libro mcp-garaje |
| 4 | Pruebas débiles. El crítico 1 marcó «pruebas por prefijo» y una copia ajena mal probada. El crítico 2 aplicó mutaciones M3a, M3b, M4 y M6 para ver si las pruebas las atrapaban. | El implementador hizo 8 arreglos en la ronda 2; el líder cerró la TZ del test, el consumo y el tope de lint. El libro no registra el resultado exacto de cada mutación ni confirma el cierre de los rechazos sin validador (ver sección 6). | Libro mcp-garaje |
| 5 | Un brief traía backticks escapados dentro de código en línea (T9). | Haiku lo corrigió. Desde entonces el código de los briefs va en bloques ``` y no en línea. | Libro b3 |
| 6 | Dos hallazgos del crítico eran falsos: «fecha futura» (el QA fija el reloj en 2027-01-04) y «fuente Wikipedia» (las especificaciones sí vienen de Wikipedia, commit b098274). | El líder los contrastó con el repo y los descartó con razón. | Libro b2 |
| 7 | Un chequeo de texto del brief buscaba también en comentarios (T10). | Los chequeos de texto apuntan solo a cadenas visibles. | Libro b4 |
| 8 | Tarea 13 entregada por Haiku con dudas («pantalla sin ver»). La tarjeta pedía «Anotar una carga» aunque el carro ya tenía consumo medido. | El líder corrigió el dato que recibe la tarjeta y agregó una aserción en el recorrido. | Libro b4 |
| 9 | El canal nativo de avisos en Android fallaba con un error nativo y la activación era silenciosa. Solo se vio en el emulador. | Canal de respaldo y mensaje con «Volver a intentar». | Libro b4 |
| 10 | Un `git add` y un `git commit` en la misma llamada se perdieron por el hook. | Llamadas separadas para cada uno. | Libro sprint |

### Lecciones

1. **Un chequeo que nadie corre no protege.** El pre-commit corre `tipos` y `lint`. El CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) corre `tipos`, `lint` y `test`. Ninguno corre `npm run qa`, que necesita Metro y un navegador: se corre en local antes de cada commit que cambie la interfaz ([movil/README.md](../movil/README.md)). [AGENTS.md](../AGENTS.md) describe lo mismo. Pendiente: decidir si el QA entra al CI.
2. **La regresión completa va antes del commit, no después.** Ocurrió dos veces.
3. **Un crítico no es prueba.** Del crítico se aceptan los hallazgos que se sostienen con el repo y se descartan los que no.
4. **Aceptar una salida solo si pasa el chequeo.** Que un subagente diga que terminó no basta.
5. **Las pruebas también se prueban.** Mutar el código y ver si la prueba falla es la forma de comprobarlo.
6. **Las fechas van en zona fija.** El registro guarda UTC; las pruebas fijan America/Panama.
7. **Briefs con código en bloques y chequeos sobre texto visible.**
8. **Sesiones largas.** Se postergaron bloques (avisos en Android) por riesgo de compactación. El costo fue un día de espera.
9. **La autoría es una heurística.** Por eso la tabla de la sección 4 lleva sus límites.

## 6. Dudas abiertas

- Los libros de `.emprender/` están excluidos por `.git/info/exclude`, así que no están en GitHub. Si el curso quiere esa evidencia publicada, hay que decidir si se suben, revisando antes los datos personales. No se enlazaron.
- El modelo del líder (Opus) viene del encargo; los libros no lo registran.
- Context7 y la skill ponytail no tienen uso registrado en los libros.
- El libro mcp-garaje dice «mutaciones detectadas» sin desglosar cuántas pasaron. Falta confirmar el resultado.
- Falta decidir si `npm run qa` entra al CI. AGENTS.md ya describe el pre-commit y el CI según los archivos (lección 1).
- El libro del sprint habla de 11 QA; hoy `movil/qa/todo.cjs` lista 10, que es la cifra vigente.
- No hay entradas de Codex después del 2026-12-03 (sección 4).
