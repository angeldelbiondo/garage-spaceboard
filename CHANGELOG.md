# Historial de cambios

Todos los cambios notables de Garage Spaceboard (nombre de trabajo) se documentan en este archivo.

El formato se inspira en Keep a Changelog. El proyecto todavía no publica versiones semánticas, así que cada bloque se identifica con su fecha: `[Sin publicar] — AAAA-MM-DD`. Los cambios van agrupados por fecha y, dentro de cada fecha, por tipo de commit (Conventional Commits). Cada línea cita el hash corto del commit en `git log`. Los merges se omiten; sus commits ya aparecen por separado.

## [Sin publicar] — 2026-12-14

### Agregado

- **mcp:** Servidor MCP de solo lectura para consultar el garaje desde un asistente (`c37ddc1`)

### Documentación

- **agents:** Cada bloque en rama local con merge --no-ff a main (`9b13edc`)

## [Sin publicar] — 2026-12-13

### Agregado

- **garaje:** Siglas de marca que distinguen en el alta de carro (`6afc056`)
- **ia:** La pestaña IA ofrece el resumen para el mecánico mientras llega el asistente (`49371b6`)
- **diseno:** Mi garaje, Recordatorios y Rutas con cifras y filas como la Ficha (`1e3d1c4`)
- **diseno:** Controles, Registrar y pesos de letra con el look adulto (`e58f7a8`)
- **diseno:** Look adulto en todas las pantallas desde las piezas compartidas (`bc6234b`)

### Corregido

- **diseno:** Pendientes del crítico del sprint (`09b1643`)
- **qa:** `npm run qa` no pasa el tema a copias (`63f6a53`)
- **diseno:** Hallazgos del crítico de la app completa (`8e260ef`)

### Documentación

- **diseno:** Look adulto global y guion de revisión en el iPhone (`81f15bb`)

### Pruebas

- **qa:** `npm run qa` corre la regresión visual completa (`69f7f39`)

## [Sin publicar] — 2026-12-11

### Agregado

- **avisos:** Avisos locales en el teléfono con permiso pedido mostrando el aviso real (`829f9ca`)
- **avisos:** ID estable por hecho y plan de hora para programar avisos (`55ac360`)
- **rutas:** Las cifras sin estimar explican por qué y piden solo el dato que falta (`8f6c42d`)
- **garaje:** Atajo de combustible con hoy o ayer, aviso de carga repetida y un solo monto con un trabajo (`5402ee9`)
- **garaje:** Muestra cuánto cuesta cada km en combustible (`9c3f1a4`)

### Corregido

- **garaje:** Una accion principal con el atajo y el dia en la vista previa del aviso (`136c07e`)
- **garaje:** Textos sin jerga en copia, ficha, hoja de vida y alta de carro (`0a4ce4d`)
- **garaje:** La lectura del tablero manda sobre el km estimado (`90b0fe4`)
- **garaje:** Precio anterior con el total del servicio y nota de ilustración solo sin foto (`75b6cbe`)

### Pruebas

- **qa:** Recorrido visual completo para pruebas de uso (`4ebc761`)

## [Sin publicar] — 2026-12-09

### Agregado

- **garaje:** Comparte la hoja de vida del carro para el mecánico o un comprador (`cbb1e1f`)
- **garaje:** Muestra cuánto pagaste la última vez por el mismo trabajo (`8dbab7a`)
- **avisos:** Decide qué avisar y cuándo solo con hechos del carro (`4f57e15`)

### Corregido

- **recordatorios:** Dice tocaba cuando la meta ya pasó (`e878962`)
- **recordatorios:** Usa el km estimado en la lista y en el detalle del servicio (`9180b15`)
- **garaje:** La ficha muestra el mismo km estimado que mi garaje (`c75a818`)
- **garaje:** Marca como estimado el servicio vencido solo por km de viajes (`185f485`)

### Documentación

- **movil:** Describe hoja de vida, precio anterior y km estimado (`97ef196`)
- **movil:** No arrancar el Metro de QA con CI=1 (`73b5548`)

## [Sin publicar] — 2026-12-03

### Documentación

- Prepara entrega universitaria de Garage Spaceboard (`b43390c`)

## [Sin publicar] — 2026-11-30

### Agregado

- **garaje:** Estima el kilometraje con viajes confirmados del carro (`242dafc`)
- **rutas:** Resume la semana de viajes por carro confirmado (`92e93c7`)

## [Sin publicar] — 2026-11-29

### Agregado

- **garaje:** Agiliza el registro de cargas repetidas (`4b16015`)
- **rutas:** Conserva el carro y las fuentes de combustible del viaje (`262697e`)

## [Sin publicar] — 2026-11-28

### Agregado

- **garaje:** Simula once colores en tres fotos de referencia (`ae81b53`)
- **garaje:** Amplia las fotos de referencia y sus créditos (`17f891f`)
- Mostrar consumo por versión y cargas del carro (`b2c7326`)

### Corregido

- **copias:** Protege el ZIP original y permite volver a compartirlo (`62d3ee2`)

## [Sin publicar] — 2026-11-19

### Agregado

- ESLint con límites de capas, CI y pre-commit en móvil (`db14900`)

### Documentación

- Filtro de hábito honesto en DISENO, AGENTS y PLAN-INICIO (`f4eabdf`)

## [Sin publicar] — 2026-11-18

### Agregado

- Guardar y restaurar una copia del garaje (`3b45ed6`)

### Corregido

- Márgenes, alineación, contraste y silueta por carrocería en la ficha (`cfff736`)

## [Sin publicar] — 2026-11-17

### Agregado

- Ficha del carro con look adulto como pantalla patrón (`62b2a31`)
- Motores, transmisión y tracción reales por generación desde Wikipedia (`b098274`)

### Documentación

- Investigar membresía iOS para el garaje (`86623a0`)

## [Sin publicar] — 2026-11-15

### Agregado

- Ficha del carro con banner y encuadre de foto propia (`9a31864`)
- Fotos reales de 26 modelos con fondo recortado (`e4f0c02`)
- Mi garaje v2 con carro ilustrado, color, panel y catálogo combinado (`a99d50c`)
- Publicar con EAS Update en la rama preview (`1944769`)
- Color de universo en formularios, vidrio en registrar e ilustraciones 3d (`fdc7183`)
- Color por universo en garaje, rutas, recordatorios e IA (`5495908`)
- Tema claro y oscuro automático con colores por función (`f575e8b`)
- Menú elástico de registrar y alta de carro por marca y modelo (`b218bf2`)

### Corregido

- Registrar flota solo sobre la barra nativa (`e480ab0`)
- Menú de registrar más rápido, con velo oscuro y opciones del mismo ancho (`18dc6fa`)

### Documentación

- Plan por fases, look adulto, medidas de Panamá y un solo Metro (`58af4fa`)
- Especificar mi garaje v2 con carro ilustrado y catálogo combinado (`1933e03`)

### Pruebas

- Probar barra nativa de pestañas con Registrar flotante (`cd72a1d`)

## [Sin publicar] — 2026-11-14

### Agregado

- Agregar garaje, registrar y recordatorios (`f1e7ae8`)
- Agregar modelo de datos del garaje v2 (`62e8615`)
- Agregar app móvil de rutas y nueva identidad visual (`e1b4b5a`)

### Documentación

- Fijar tope de IA y agregar mascota al alcance (`b73eacc`)
- Definir alcance del lanzamiento público (`572d9bf`)
- Documentar preview móvil en Windows y iPhone (`9d24906`)

## [Sin publicar] — 2026-11-13

### Agregado

- Iniciar bitácora visual del garaje (`6ff2788`)

