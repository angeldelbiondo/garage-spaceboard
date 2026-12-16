# Garage Spaceboard · API y contratos

**Estado del documento:** contratos del código al 14 de diciembre de 2026, con esquema 7 y 6 herramientas MCP.
**Propósito:** fijar qué funciones usan las pantallas, qué formato tiene la copia ZIP y qué responde cada herramienta del servidor MCP. Las salidas de ejemplo coinciden con las aserciones de `movil/pruebas/mcp.test.mts`.

**No hay API HTTP ni servidor propio.** La app no expone endpoints ni abre un puerto. El único proceso que responde a un cliente es el servidor MCP, que habla por stdio con un programa local. Lo demás son funciones internas y un archivo que la persona guarda y comparte.

| Superficie | Qué es | Quién la usa | Red |
|---|---|---|---|
| 1. Módulos de dominio | Funciones TypeScript de `movil/src/datos` y `movil/src/rutas` | Las pantallas de la app | No |
| 2. Formato de copia | ZIP con `datos.json` y las fotos | «Tus datos» de la app y el servidor MCP | No |
| 3. Servidor MCP | 6 herramientas de solo lectura por stdio | Un cliente MCP local (Claude Desktop, Claude Code) que lanza el proceso | No abre red |

**Convenciones comunes:**

- Unidades: dinero en centavos, kilometraje en km, distancias en metros, fechas `AAAA-MM-DD`, marcas de tiempo en epoch ms. Detalle en [data-model.md](data-model.md#3-unidades).
- Las validaciones de escritura lanzan `Error` con un mensaje en español listo para mostrar ([bitacora.ts](../../movil/src/datos/bitacora.ts)).
- `hoy` por defecto es `hoyLocal()`, el día local del equipo.

## 1. Módulos de dominio

Solo firmas exportadas principales. Las pantallas las llaman dentro de la app; no son rutas de red.

### 1.1 Bitácora: `movil/src/datos/bitacora.ts`

| Función | Devuelve | Unidades y notas |
|---|---|---|
| `leerCarros(db)` | `Promise<Carro[]>` | En orden de creación |
| `leerCarro(db, id)` | `Promise<Carro \| null>` | |
| `leerEventos(db, carroId)` | `Promise<Evento[]>` | Más reciente primero. `costo` en centavos, `odometro` en km, `litros` en L |
| `leerEvento(db, id, carroId)` | `Promise<DetalleEvento \| null>` | Incluye `items` y `fotos` |
| `guardarCarro(db, carro, editar?, kmInicial?)` | `Promise<void>` | Valida apodo (1 a 40), año (1900 a 2100) y las listas. Con `kmInicial` crea en la misma transacción el evento `odometro` con id `${id}-km-inicial` |
| `guardarFotoCarro(db, id, anterior, foto, encuadre)` | `Promise<void>` | Falla si la foto cambió desde que se abrió la ficha |
| `guardarEvento(db, evento, editar?)` | `Promise<void>` | Reglas por tipo (abajo). `total = costo ?? suma de items` |
| `borrarCarro(db, id)` | `Promise<string[]>` | Borra en cascada. Devuelve los archivos de foto que la app debe borrar |
| `borrarEvento(db, id, carroId)` | `Promise<string[]>` | Igual, para un evento |
| `leerAvisos(db, carroId)` | `Promise<Aviso[]>` | Solo `activo = 1` |
| `guardarAviso(db, aviso)` | `Promise<void>` | Título de 1 a 60. `cadaDias` de 1 a 36,500. `cadaKm` mayor que 0 exige `desdeKm` |
| `avisosVisibles(db, carroId, hoy?, km?)` | `Promise<AvisoVisible[]>` | Agrega `vence`, `vencido` y `faltanKm`. `km` puede ser un estimado con viajes |
| `preciosAnteriores(db, carroId, excluirEventoId?)` | `Promise<Map<string, {costo, fecha, total}>>` | Último costo de cada trabajo, en centavos. La clave sale de `claveTrabajo` |
| `odometroActual(db, carroId)` | `Promise<number \| null>` | Mayor `odometro_km` sin filtro de fecha |
| `leerUltimaCarga(db, carroId, hoy?)` | `Promise<{fecha, costo, litros} \| null>` | Última carga con monto |
| `leerCargasAntes(db, carroId, fecha, inicioMs)` | `Promise<Evento[]>` | Cargas de combustible anteriores a un momento. Lo usan las rutas |

Utilidades de la misma bitácora:

| Función | Ejemplo de salida | Nota |
|---|---|---|
| `hoyLocal(fecha?)` | `"2026-12-14"` | Día local, sin UTC |
| `sumarDias(fecha, n)` | Fecha desplazada | |
| `dinero(centavos)` | `"$57.00"` con 5700 | Formato panameño |
| `centavos("57.00")` | `5700` | Devuelve `NaN` si no es un número válido, no `null` |
| `fechaLegible("2026-11-12")` | `"12 nov 2026"` | |
| `leerFechaDMA("12/11/2026")` | `"2026-11-12"` o `null` | Entrada día/mes/año |
| `resumirTrabajos(items)` | `"Cambio de aceite y filtro de aceite"` | Título del evento, máximo 80 |

Reglas de `guardarEvento` ([bitacora.ts:201-250](../../movil/src/datos/bitacora.ts)):

- `odometro` exige km. `combustible` exige costo mayor que 0. Los litros solo van en `combustible`.
- `nota` y `falla` exigen título o notas. `reparacion` exige título. `mantenimiento` exige al menos un trabajo.
- Con `recordatorioId`: solo un `mantenimiento` del mismo carro y con el aviso activo. Un aviso por km exige el odómetro del evento.

### 1.2 Panel y cálculos: `panel.ts`, `garaje.ts`, `hoja-de-vida.ts`

| Función | Devuelve | Unidades y notas |
|---|---|---|
| `kmActual(eventos, hoy?)` | `number \| null` | km. Mayor lectura del tablero con fecha ≤ hoy. Nunca incluye viajes |
| `kmEstimado(eventos, recorridos, hoy?)` | `{lectura, extraKm, viajes, km, estimado}` | km. `km` = lectura más viajes posteriores a su día, redondeados. Los viajes del mismo día se excluyen |
| `gastoDelMes(eventos, hoy?)` | `{centavos \| null, parcial, eventos}` | Centavos. `parcial` es true si falta un monto |
| `vencimientos(avisos, eventos, hoy?, km?)` | Lista ordenada de `{aviso, vence, faltanKm, faltanDias, vencido, progreso}` | km y días. `progreso` va de 0 a 1 |
| `proximoVencimiento(...)` | Primer elemento de `vencimientos` o `null` | |
| `textoServicio(proximo, estimado)` | `{plazo, estado}` | Textos como «Ya toca» o «≈ 3,980 km (estimado)» |
| `consumoDelCarro(eventos, carro, hoy?, catalogo?)` | `{valor, etiqueta, ...} \| null` | `valor` en km/L. `etiqueta` es `medido` o `estimado`. Un carro eléctrico devuelve null |
| `costoPorKm(eventos, carro, hoy?, catalogo?)` | `{centavosKm, precioLitro, fecha, etiqueta} \| null` | Centavos por km. `precioLitro` en centavos por litro |
| `grupoFecha(fecha, hoy?)` | `"Esta semana"`, `"Mayo"`, `"Mayo 2025"` | Agrupa la línea de tiempo |
| `proximoAviso(recordatorio, ultimo)` ([garaje.ts:153](../../movil/src/datos/garaje.ts)) | `{fecha, km} \| null` | `null` si un aviso único ya se cumplió |
| `ultimoCumplimiento(db, recordatorioId)` ([garaje.ts:165](../../movil/src/datos/garaje.ts)) | `{fecha, odometroKm} \| null` | Último evento que cumplió el aviso |
| `hojaDeVida(carro, eventos, recorridos, hoy?)` | `string` | Texto para el mecánico. El kilometraje del tablero va aparte del estimado |
| `iniciarDatos(db, hasta?)` ([garaje.ts:131](../../movil/src/datos/garaje.ts)) | `Promise<void>` | Aplica las migraciones pendientes |
| `esquemaActual` ([garaje.ts:129](../../movil/src/datos/garaje.ts)) | `7` | Cantidad de migraciones |

### 1.3 Consumo: `consumo.ts`, `consumo-referencias.json`

| Función | Devuelve | Notas |
|---|---|---|
| `identidadConsumo(carro)` | `string` (JSON) | Clave normalizada: marca, modelo, año, combustible, motor, transmisión, tracción y carrocería |
| `versionesDe(carro, catalogo?)` | `ReferenciaConsumo[]` | Filas del catálogo que coinciden con el carro |
| `referenciaDe(carro, catalogo?)` ([consumo.ts:32](../../movil/src/datos/consumo.ts)) | `ReferenciaConsumo \| null` | La fila confirmada en `referenciaConsumoId` |
| `litrosPorCien(kmLitro)` ([consumo.ts:37](../../movil/src/datos/consumo.ts)) | Texto `"X L/100 km"` | Calcula `100 / km/L`, con un decimal |
| `kilometrosPorLitro(kmLitro)` | Texto `"X km/L"` | Formato alternativo |

El catálogo tiene 58 filas. Cada una trae `litrosCienKm`, `mercado`, `ciclo`, `fuente`, `url` y `version` ([consumo-referencias.ts](../../movil/src/datos/consumo-referencias.ts)).

### 1.4 Notificaciones: `notificaciones.ts` y `avisos-telefono.ts`

| Función | Devuelve | Notas |
|---|---|---|
| `notificacionesDelCarro(carro, avisos, eventos, hoy, odometro)` ([notificaciones.ts:28](../../movil/src/datos/notificaciones.ts)) | `Notificacion[]` | Un aviso por hecho real. Si faltan `anticipoKm` o menos, avisa por km; si no, por fecha. `id` = `${avisoId}:km${meta}` o `${avisoId}:${fecha}` |
| `planDeAvisos(notificaciones, enviados, ahora, hora?)` ([notificaciones.ts:57](../../movil/src/datos/notificaciones.ts)) | `AvisoProgramado[]` | Hora fija de 9:00. Si esa hora ya pasó, sale mañana a la misma hora. Omite los ids ya enviados |
| `notificacionesDelGaraje(db)` ([avisos-telefono.ts:49](../../movil/src/avisos-telefono.ts)) | `Notificacion[]` | Todos los carros, ordenados por día |
| `sincronizarAvisos(db)` ([avisos-telefono.ts:59](../../movil/src/avisos-telefono.ts)) | `Promise<void>` | Cancela los avisos que ya no tienen hecho, programa los nuevos con `expo-notifications` y guarda los ids enviados |
| `anticipoKm` ([notificaciones.ts:21](../../movil/src/datos/notificaciones.ts)) | `500` | Km de anticipo para un aviso por kilometraje |
| `frasesProhibidas` ([notificaciones.ts:24](../../movil/src/datos/notificaciones.ts)) | 7 frases | Ningún texto de aviso puede contenerlas. La prueba [notificaciones.test.mts:47](../../movil/pruebas/notificaciones.test.mts) lo verifica |

Los avisos se llaman desde [avisos-ui.tsx](../../movil/src/avisos-ui.tsx). En el teléfono, `estadoAvisos()` devuelve `activos`, `sin-pedir` o `negados`. La variante web ([avisos-telefono.web.ts:7](../../movil/src/avisos-telefono.web.ts)) devuelve `no-disponible`.

### 1.5 Copia: `copia.ts`, `copia-zip.ts`, `copias-archivos.ts`

| Función | Devuelve | Notas |
|---|---|---|
| `datosParaCopia(db)` ([copia.ts:44](../../movil/src/datos/copia.ts)) | `Copia` | Lee las tablas presentes. De `ajustes` solo exporta `ultima_copia` |
| `conteosActuales(db)` ([copia.ts:37](../../movil/src/datos/copia.ts)) | `Conteos` | Los seis conteos de la copia |
| `prepararCopia(fuente, recursos)` ([copia.ts:91](../../movil/src/datos/copia.ts)) | `Preparada {datos, carpeta, fotos}` | Valida el ZIP y lo migra en una base temporal. No toca la base real. La usan el botón «Reemplazar» de Tus datos ([tus-datos.tsx:78](../../movil/src/app/tus-datos.tsx)) y el servidor MCP |
| `guardarCopia(db, recursos)` ([copia.ts:120](../../movil/src/datos/copia.ts)) | `{datos, ruta}` | Escribe `exportadas/<uuid>/Garage Spaceboard AAAA-MM-DD.zip` |
| `restaurarCopia(db, preparada, recursos, deshacer?)` ([copia.ts:127](../../movil/src/datos/copia.ts)) | `Conteos` | Reemplaza los datos en una transacción. Con `deshacer = true` no guarda otra copia previa ([tus-datos.tsx:86](../../movil/src/app/tus-datos.tsx)) |
| `leerAjuste(db, clave)` / `guardarAjuste(db, clave, valor)` ([copia.ts:31-36](../../movil/src/datos/copia.ts)) | `string \| null` / `void` | Tabla `ajustes` |
| `resumenCopia(c)` ([copia.ts:165](../../movil/src/datos/copia.ts)) | Texto como «2 carros, 3 registros, 1 foto» | Para la pantalla |
| `copiar(almacen, desde, hasta)` ([copia-zip.ts:21](../../movil/src/datos/copia-zip.ts)) | `void` | Copia por bloques de 64 KiB |
| `guardarZip(almacen, ruta, datos, fotos)` ([copia-zip.ts:32](../../movil/src/datos/copia-zip.ts)) | `void` | `datos.json` comprimido con deflate, nivel 6. Las fotos se guardan sin comprimir |
| `leerZip(fuente, almacen, carpeta)` ([copia-zip.ts:103](../../movil/src/datos/copia-zip.ts)) | `{json, fotos}` | Revisa el directorio ZIP y el CRC antes de usar el contenido |
| `nombreFoto` ([copia-zip.ts:6](../../movil/src/datos/copia-zip.ts)) | Expresión regular | `UUID` seguido de `jpg`, `png`, `webp`, `heic`, `gif` o `avif` |
| `ErrorCopia` ([copia-zip.ts:9](../../movil/src/datos/copia-zip.ts)) | Error con `tipo`: `ajena`, `nueva`, `danada` o `limite` | Mensajes en la sección 2 |
| `recursosCopia`, `elegirCopia()`, `compartirCopia(ruta)`, `limpiarCopiaCompartida(ruta?)` ([copias-archivos.ts](../../movil/src/copias-archivos.ts)) | Adaptadores de archivos | Usan expo-file-system, expo-document-picker y expo-sharing. Ver sección 2.4 |

### 1.6 Rutas: `movil/src/rutas/`

| Módulo | Función | Devuelve | Unidades y notas |
|---|---|---|---|
| `datos.ts` | `esquemaViaje` ([datos.ts:18](../../movil/src/rutas/datos.ts)) | Esquema zod | Forma del JSON de viaje (ver [data-model.md](data-model.md#5-json-de-viajes-viajesresumen)) |
| `datos.ts` | `leerViajes(db)`, `leerViajesDelCarro(db, carroId)`, `leerViaje(db, id)` | `Viaje[]` o `Viaje \| null` | Validan cada JSON con `esquemaViaje` |
| `datos.ts` | `guardarViaje(db, viaje)` ([datos.ts:68](../../movil/src/rutas/datos.ts)) | `Promise<void>` | Lanza «El viaje ya está asociado a otros datos.» si la regla de carro no se cumple |
| `semanal.ts` | `fechaPanama(instante)` ([semanal.ts:8](../../movil/src/rutas/semanal.ts)) | `"AAAA-MM-DD"` | Panamá en UTC−5 fijo, sin horario de verano |
| `semanal.ts` | `recorridosDe(viajes)` | `{fecha, metros}[]` | Entrada de `kmEstimado` |
| `semanal.ts` | `resumenSemanal(viajes)` ([semanal.ts:40](../../movil/src/rutas/semanal.ts)) | `{viajes, parciales, metros, tiempo, litros, costo}` | `litros` y `costo` solo suman viajes con contexto y sin carro eléctrico |
| `semanal.ts` | `motivoSinDato(viajes, cifra, actual?)` ([semanal.ts:68](../../movil/src/rutas/semanal.ts)) | `{texto, carroId} \| null` | Explica por qué una cifra semanal quedó sin valor |
| `combustible.ts` | `combustibleDelViaje(carro, cargas, fecha)` ([combustible.ts:8](../../movil/src/rutas/combustible.ts)) | `{contexto, kmLitro, precioLitro}` | `kmLitro` en km/L. `precioLitro` en **dólares** por litro |
| `combustible.ts` | `estimacionAlIniciar(db, carro, inicioMs, fecha?, soloDiasAnteriores?)`, `capturarEstimaciones(db, carros, inicioMs)` | Estimación por carro | Se toma al iniciar el viaje, para guardarla con el viaje |
| `medicion.ts` | `acumular(medicion, punto, inicio, ahora)` ([medicion.ts:37](../../movil/src/rutas/medicion.ts)) | `Medicion` | Descarta puntos con precisión fuera de 0 a 50 m o con más de 15 s de retraso. Suma metros solo si el desplazamiento llega al umbral, que es 8 m o el promedio de precisión si es mayor. Un salto mayor a 100 m/s (más la precisión) marca `parcial` y no se suma. Un hueco mayor a `esperaSenalMs` (30 s) también marca `parcial` |
| `medicion.ts` | `velocidad(punto)`, `estimarCombustible(metros, kmLitro, precioLitro)` ([medicion.ts:71](../../movil/src/rutas/medicion.ts)) | km/h o `null`; `{litros, centavos} \| null` | Metros de entrada. Los centavos salen de litros por precio por litro |
| `seguimiento.ts` | `useSeguimiento(capturarInicio)` ([seguimiento.ts:10](../../movil/src/rutas/seguimiento.ts)) | Hook con `iniciar`, `terminar`, `fase`, `aviso`, `sesion`, `segundos`, `velocidadKmh` y `estadoSenal` | Hook de React que controla el registro de un viaje |
| `ubicacion.ts` | `pedirUbicacion()`, `seguirUbicacion(leer, fallo)` | Permiso y suscripción | expo-location con precisión alta y una lectura cada 3 s. Variante web en `ubicacion.web.ts` |

`resumen.tsx` exporta componentes de pantalla (`Lecturas`, `TotalesSemanal`, `Costo`). No son una API y quedan fuera de este documento.

## 2. Formato de la copia ZIP

### 2.1 Archivo

- Nombre: `Garage Spaceboard AAAA-MM-DD.zip`, con la fecha local de la copia ([copia.ts:122](../../movil/src/datos/copia.ts)).
- Ubicación en el teléfono: `exportadas/<uuid>/`. La app la comparte con el selector del sistema ([copias-archivos.ts:66-69](../../movil/src/copias-archivos.ts)).
- Contenido:

| Entrada del ZIP | Obligatoria | Compresión | Contenido |
|---|---|---|---|
| `datos.json` | Sí | Deflate, nivel 6 | Todo el garaje en JSON ([copia-zip.ts:46](../../movil/src/datos/copia-zip.ts)) |
| `fotos/<UUID>.<ext>` | Una por foto referenciada | Sin comprimir (método 0) | Archivo de la foto ([copia-zip.ts:54](../../movil/src/datos/copia-zip.ts)) |

Un ZIP de prueba sin fotos tiene una sola entrada, `datos.json`, con método 8 (deflate).

### 2.2 Estructura de `datos.json`

El ejemplo sale del fixture de [mcp.test.mts](../../movil/pruebas/mcp.test.mts): datos ficticios, dos carros y tres registros. Los conteos son los que produjo la copia real.

```json
{
  "formato": "garage-spaceboard-copia",
  "version": 1,
  "esquema": 7,
  "creada": "2026-12-15T02:30:00.000Z",
  "conteos": { "carros": 2, "registros": 3, "items": 2, "avisos": 1, "viajes": 1, "fotos": 0 },
  "tablas": {
    "carros": [ { "id": "uno", "apodo": "Corolla QA", "marca": "Toyota", "modelo": "Corolla", "anio": 2019, "...": "..." } ],
    "recordatorios": [ { "id": "r1", "carro_id": "uno", "titulo": "Cambio de aceite", "cada_km": 5000, "...": "..." } ],
    "eventos": [ { "id": "e1", "carro_id": "uno", "tipo": "mantenimiento", "...": "..." } ],
    "items": [ { "id": "e1-0", "evento_id": "e1", "descripcion": "Cambio de aceite", "costo_centavos": 4500 } ],
    "fotos": [],
    "mensajes_ia": [],
    "viajes": [ { "id": "...", "inicio_ms": 1797087600000, "resumen": "{...JSON del viaje...}", "carro_id": "uno" } ],
    "ajustes": []
  }
}
```

Campos de nivel superior:

| Campo | Tipo | Regla |
|---|---|---|
| `formato` | texto | Debe ser `garage-spaceboard-copia` |
| `version` | entero | Debe ser `1` |
| `esquema` | entero | `user_version` de la base que la creó. Entre 1 y la versión de la app |
| `creada` | fecha ISO con zona | Momento de creación |
| `conteos` | objeto | `carros`, `registros` (eventos), `items`, `avisos` (recordatorios), `viajes` y `fotos` (nombres distintos de carros y fotos). Se recalculan al leer y deben coincidir |
| `tablas` | objeto | Filas de cada tabla como objetos con los nombres de columna. Una copia debe traer exactamente las tablas que existen en su `esquema` |

`ajustes` solo exporta la fila `ultima_copia`. La ruta local de «Deshacer» nunca viaja ([copia.ts:51-52](../../movil/src/datos/copia.ts)).

### 2.3 Reglas de lectura y límites

Orden de validación ([copia.ts:91-118](../../movil/src/datos/copia.ts), [copia-zip.ts:71-101](../../movil/src/datos/copia-zip.ts)):

1. Estructura del ZIP: directorio de fin de archivo, sin cifrar ni multi-disco, métodos 0 u 8, nombres válidos, sin entradas repetidas y CRC correcto antes de tocar SQLite.
2. `formato` distinto de `garage-spaceboard-copia` o falta `datos.json`: se rechaza como `ajena`.
3. `version` mayor que 1 o `esquema` mayor que 7: se rechaza como `nueva`.
4. Forma de `datos.json` con zod: `creada`, `conteos` y `tablas`. Si falla, `danada`.
5. Los conteos recalculados deben coincidir con los declarados, y las fotos del ZIP deben ser exactamente las que referencian `carros.foto` y `fotos.archivo`.
6. La copia se migra en una base `:memory:` hasta su `esquema` y luego hasta la versión actual. Solo entonces se insertan las filas.
7. Cada fila se revisa: columnas existentes, tipo de dato, fecha ISO, límites, `ajustes` solo con `ultima_copia` y viajes con JSON válido y coherente. Después, `PRAGMA foreign_key_check` debe estar vacío y no puede haber eventos cruzados entre carros ([copia.ts:59-89](../../movil/src/datos/copia.ts)).

Límites:

| Límite | Valor | Dónde |
|---|---|---|
| Tamaño total del ZIP | 2 GB (2,000,000,000 bytes) | [copia-zip.ts:41](../../movil/src/datos/copia-zip.ts), [copia-zip.ts:73](../../movil/src/datos/copia-zip.ts) |
| Cantidad de fotos al escribir | Máximo 9,999 | [copia-zip.ts:33](../../movil/src/datos/copia-zip.ts) |
| Cantidad de entradas al leer | Máximo 10,000 en el directorio. Si pasa, la copia se rechaza como `danada` | [copia-zip.ts:81](../../movil/src/datos/copia-zip.ts) |
| Tamaño de cada foto | Entre 1 byte y 25,000,000 bytes | [copia-zip.ts:51](../../movil/src/datos/copia-zip.ts), [copia-zip.ts:93](../../movil/src/datos/copia-zip.ts) |
| Tamaño de `datos.json` | Máximo 32 MiB (33,554,432 bytes) | [copia-zip.ts:8](../../movil/src/datos/copia-zip.ts) |
| Nombre de entrada | Entre 1 y 128 bytes | [copia-zip.ts:88](../../movil/src/datos/copia-zip.ts) |
| Columnas `_km` y `_centavos` | Máximo 999,999,999 | [copia.ts:75](../../movil/src/datos/copia.ts) |
| `cada_dias` | Máximo 36,500 | [copia.ts:74](../../movil/src/datos/copia.ts) |
| Lectura por bloques | 64 KiB | [copia-zip.ts:7](../../movil/src/datos/copia-zip.ts) |

Errores (`ErrorCopia`, [copia-zip.ts:12-15](../../movil/src/datos/copia-zip.ts)):

| `tipo` | Cuándo | Mensaje que ve la persona |
|---|---|---|
| `ajena` | No es de Garage Spaceboard | Este archivo no es una copia de Garage Spaceboard. |
| `nueva` | Viene de una versión más nueva de la app | Esta copia viene de una versión más nueva. Actualiza la app y vuelve a intentar. |
| `danada` | Cualquier validación falla | No pudimos leer esta copia. Tus datos siguen igual. |
| `limite` | Supera un límite de la tabla anterior | Esta copia supera el límite: 2 GB en total, 9,999 fotos, 25 MB por foto o 32 MB de datos. Tus datos siguen igual. |

### 2.4 Reemplazar, Deshacer y exportar

Reemplazar, o «Restaurar» en el código ([copia.ts:127-163](../../movil/src/datos/copia.ts)):

1. Guarda la copia actual como `copias/<id>/copia-previa.zip`. Con `deshacer = true` se omite.
2. Copia cada foto a `garaje-fotos/` con un nombre nuevo (`<uuid>.<ext>`). Nunca sobrescribe una foto existente.
3. En una sola transacción borra las tablas en orden inverso, inserta las de la copia y guarda la ruta de `copia_previa`.
4. Solo después de confirmar, borra las fotos anteriores y la carpeta de la copia previa anterior.
5. Si algo falla antes de confirmar, borra las fotos nuevas y la carpeta de trabajo.

Deshacer usa la misma función con `deshacer = true` ([tus-datos.tsx:86](../../movil/src/app/tus-datos.tsx)). Lee la copia guardada en `copia_previa`.

Exportar ([copia.ts:120-125](../../movil/src/datos/copia.ts)): al preparar una copia nueva, [copias-archivos.ts:71-80](../../movil/src/copias-archivos.ts) borra las exportaciones con más de 24 horas, excepto la que se ofrece para reintentar. Detalle de uso en [COPIAS.md](../../movil/COPIAS.md).

Adaptadores del teléfono ([copias-archivos.ts](../../movil/src/copias-archivos.ts)): en Android, el selector entrega el archivo original; en iOS, el selector lo copia a la caché de la app. La copia temporal se hace en `:memory:` ([copias-archivos.ts:30](../../movil/src/copias-archivos.ts)).

## 3. Herramientas MCP

Fuente: [MCP.md](../../movil/MCP.md) y [garaje-mcp.mts](../../movil/mcp/garaje-mcp.mts).

| Dato | Valor |
|---|---|
| Proceso | `node mcp/garaje-mcp.mts <copia.zip>`, o la variable `GARAJE_COPIA` ([garaje-mcp.mts:298-314](../../movil/mcp/garaje-mcp.mts)) |
| Transporte | stdio, JSON-RPC. Todo log va a stderr |
| Nombre y versión | `garaje` `0.1.0` ([garaje-mcp.mts:203](../../movil/mcp/garaje-mcp.mts)) |
| SDK | `@modelcontextprotocol/server` 2.5 (devDependency). Validación con `zod` v4 |
| Solo lectura | Las seis herramientas llevan `readOnlyHint: true`. La base queda con `PRAGMA query_only = ON` ([garaje-mcp.mts:78](../../movil/mcp/garaje-mcp.mts)) |
| Red | Ninguna. La respuesta sale del cliente, que decide dónde la procesa ([MCP.md:22](../../movil/MCP.md)) |
| Node | 22.18 o más nuevo ([MCP.md:58](../../movil/MCP.md)) |

Convenciones comunes:

- **Éxito:** el texto de la respuesta termina con una línea de pie: `Datos de la copia del AAAA-MM-DD. Fecha de referencia: AAAA-MM-DD.` La primera fecha es el día local de creación de la copia; la segunda, el día de referencia de los cálculos ([garaje-mcp.mts:83](../../movil/mcp/garaje-mcp.mts)).
- **Error recuperable:** `isError: true` con solo el texto, sin pie. El asistente puede corregir la llamada ([garaje-mcp.mts:207-214](../../movil/mcp/garaje-mcp.mts)).
- **Error de validación:** lo produce el SDK antes de llegar a la herramienta. El texto empieza con `Input validation error`.
- **Carro (`carro`):** acepta el id exacto o el apodo, sin distinguir mayúsculas ni espacios de los extremos. Nunca adivina: si hay más de un carro y no se indica, responde con error ([garaje-mcp.mts:88-106](../../movil/mcp/garaje-mcp.mts)).

Cada ejemplo de salida es el texto que devolvió el proceso real (`node mcp/garaje-mcp.mts <zip>`, por stdio) con el mismo SQL de fixture que usa [mcp.test.mts](../../movil/pruebas/mcp.test.mts) y la fecha de referencia 2026-12-14. Los datos son ficticios: «Corolla QA» y «Moto QA».

### 3.1 `listar_carros`

- **Descripción:** lista los carros de la copia con apodo, marca, modelo, año e id.
- **Entrada:** ninguna (`z.object({})`).
- **Salida:**

```text
2 carros en la copia:
- Corolla QA: Toyota Corolla 2019 (id: uno)
- Moto QA (id: dos)

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

- **Errores:** sin carros, la respuesta es «La copia no tiene carros.» sin `isError`.

### 3.2 `resumen_del_carro`

- **Entrada:** `carro?` (texto). Obligatorio si hay más de un carro.
- **Salida (carro «uno»):**

```text
Corolla QA (Toyota Corolla 2019)
Kilometraje: ≈ 45,020 km (estimado: tablero 44,990 km + 30 km de viajes).
Gasto de este mes: $32.00.
Consumo: sin dato.
Costo por km: sin dato.
Próximo servicio: Cambio de aceite: pendiente, faltan ≈ 3,980 km (estimado).

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

- **Salida (carro «tres», con consumo de referencia):**

```text
Sedán QA (Toyota Corolla 2024)
Kilometraje: 1,000 km (lectura del tablero).
Gasto de este mes: $32.00.
Consumo: 6.8 L/100 km (estimado de referencia: Natural Resources Canada, Canadá, combinado de cinco ciclos).
Costo por km: $0.07 (estimado con el consumo de referencia).
Próximo servicio: sin recordatorios.

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

- **Errores (`isError: true`):**
  - Sin `carro` y con dos carros: `Hay 2 carros: Corolla QA, Moto QA. Indica cuál con «carro».`
  - Carro inexistente: `No encontré el carro «Civic». Carros en la copia: Corolla QA, Moto QA.`
  - Apodo repetido: `Hay 2 carros con el apodo «Moto QA»: Moto QA (id: dos), Moto QA (id: cuatro). Indica el id con «carro».`

### 3.3 `historial`

- **Entrada:**
  - `carro?`: texto.
  - `tipo?`: `mantenimiento`, `reparacion`, `combustible`, `odometro`, `falla` o `nota`. Sin distinguir mayúsculas.
  - `desde?` y `hasta?`: `AAAA-MM-DD`, ambos incluidos.
  - `limite?`: entero de 1 a 200. Por defecto 50.
- **Salida (carro «uno», sin filtros):**

```text
3 registros de Corolla QA:
- 2026-12-10 · Kilometraje · 44,990 km
- 2026-12-05 · Combustible · 44,620 km · $32.00 · 30 L
- 2026-11-14 · Mantenimiento · Cambio de aceite y Filtro de aceite · 44,000 km · $57.00

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

- **Salida (con `tipo: "Mantenimiento"` y `desde: "2026-11-01"`):**

```text
1 registro de Corolla QA:
- 2026-11-14 · Mantenimiento · Cambio de aceite y Filtro de aceite · 44,000 km · $57.00

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

- **Salida con `limite: 1`:** `3 registros de Corolla QA (muestro el más reciente):` seguido de una sola línea.
- **Errores:**
  - `desde` posterior a `hasta`: `«desde» (2026-12-06) es posterior a «hasta» (2026-12-01).`
  - `limite: 0`: `Input validation error: Invalid arguments for tool historial: limite: Too small: expected number to be >=1`. Mensaje del SDK, no fijado en pruebas: `mcp.test.mts` solo comprueba que `isError` sea true.
  - Carro sin registros con ese filtro: `Moto QA no tiene registros con ese filtro.` (sin `isError`).

### 3.4 `hoja_de_vida`

- **Descripción:** el mismo texto que «Resumen para tu mecánico» en la app.
- **Entrada:** `carro?`.
- **Salida (carro «uno»):**

```text
Hoja de vida · Corolla QA
Toyota Corolla · 2019
Kilometraje del tablero: 44,990 km (10 dic 2026)
Desde entonces, unos 30 km más en 1 viaje registrado en la app.

Servicios y reparaciones (1):
- 14 nov 2026 · Cambio de aceite y Filtro de aceite · 44,000 km · $57.00
Total en servicios y reparaciones: $57.00

Generada el 14 dic 2026 con los datos que anotó su dueño en Garage Spaceboard. No es una inspección.

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

El tablero y el estimado van en líneas separadas. El estimado lleva «unos» como señal de aproximación ([MCP.md:27](../../movil/MCP.md)).

### 3.5 `recordatorios`

- **Entrada:** `carro?`.
- **Salida (carro «uno»):**

```text
Recordatorios de Corolla QA:
- Cambio de aceite: pendiente, faltan ≈ 3,980 km (estimado)

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

- **Salida con el odómetro en 49,500 km (fixture con lectura vencida):** `- Cambio de aceite: Ya toca`. Vencido solo muestra el estado, sin «faltan».
- **Sin recordatorios:** `Moto QA no tiene recordatorios activos.`

### 3.6 `precios_anteriores`

- **Entrada:**
  - `carro?`.
  - `trabajo?`: texto. Busca dentro del nombre, sin distinguir mayúsculas. «Filtro» encuentra «filtro de aceite».
- **Salida (carro «uno»):**

```text
Últimos precios en Corolla QA:
- cambio de aceite: $45.00 el 2026-11-14 (servicio completo: $57.00)
- filtro de aceite: $12.00 el 2026-11-14 (servicio completo: $57.00)

Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.
```

- **Trabajo sin precio:** `No hay precios anotados para «llantas» en Corolla QA.`

### 3.7 Errores al abrir la copia

El proceso no arranca si la copia no pasa la validación de la sección 2.3. Escribe el motivo en stderr y sale con código 1. Probado con copias ajena y de versión nueva:

| Caso | Salida en stderr |
|---|---|
| `formato` ajeno | `No pude abrir la copia: Este archivo no es una copia de Garage Spaceboard.` |
| `version` 99 | `No pude abrir la copia: Esta copia viene de una versión más nueva. Actualiza la app y vuelve a intentar.` |

En Node 24 el proceso también imprime un aviso `MODULE_TYPELESS_PACKAGE_JSON` en stderr, porque [movil/package.json](../../movil/package.json) no declara `"type"`. Va por stderr y no afecta al canal stdout.

### 3.8 Verificación

- `pruebas/mcp.test.mts` tiene 27 casos. Pasaron los 27 al ejecutarlo para este documento.
- La prueba `proceso real` arranca el servidor con `StdioClientTransport`, lista las seis herramientas y llama a `listar_carros`.
- Las salidas de la sección 3 salieron de un proceso stdio real con el fixture de la prueba. No se compararon una por una con las aserciones de `mcp.test.mts`; la prueba y el ejemplo usan el mismo código de servidor.
