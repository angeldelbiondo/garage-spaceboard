# Garage Spaceboard · Modelo de datos

**Estado del documento:** especificación del esquema real al 14 de diciembre de 2026, con versión de esquema 7.
**Propósito:** describir cómo se guarda el garaje en el teléfono: tablas, columnas, restricciones, unidades y la historia de cada migración. Todo lo afirmado sale de las migraciones y del código citado; lo que no está construido se marca como previsto.

**Fuentes:**

- [garaje.ts](../../movil/src/datos/garaje.ts): migraciones (`migraciones`), `esquemaActual` e `iniciarDatos`.
- [bitacora.ts](../../movil/src/datos/bitacora.ts): escritura y lectura de carros, eventos, avisos y fotos.
- [datos.ts (rutas)](../../movil/src/rutas/datos.ts): JSON de viajes (`esquemaViaje`) y su guardado.
- [copia.ts](../../movil/src/datos/copia.ts): tablas que entran en una copia.
- [_layout.tsx](../../movil/src/app/_layout.tsx) y [copias-archivos.ts](../../movil/src/copias-archivos.ts): cómo se abre la base en el teléfono.

## 1. Resumen

| Concepto | Valor | Fuente |
|---|---|---|
| Motor | SQLite local con expo-sqlite, en el teléfono. Sin servidor ni sincronización. | [_layout.tsx:37](../../movil/src/app/_layout.tsx) |
| Archivo | `garaje.db` | [_layout.tsx:37](../../movil/src/app/_layout.tsx) |
| Tablas | 8: `carros`, `recordatorios`, `eventos`, `items`, `fotos`, `mensajes_ia`, `viajes`, `ajustes` | Verificado al aplicar las migraciones |
| Índices | 3: `eventos_por_carro`, `eventos_por_recordatorio`, `viajes_por_carro` | [garaje.ts:76-77, 104](../../movil/src/datos/garaje.ts) |
| Migraciones | 7. `user_version` pasa de 0 a 7 | [garaje.ts:107-129](../../movil/src/datos/garaje.ts) |
| Principio | Se guardan hechos. Los resultados (kilometraje actual, consumo, próximo aviso) se calculan al leer. | [garaje.ts:12-16](../../movil/src/datos/garaje.ts) |

### 1.1 Diagrama entidad-relación

```mermaid
erDiagram
    carros ||--o{ recordatorios : "tiene avisos"
    carros ||--o{ eventos : "tiene registros"
    carros ||--o{ mensajes_ia : "conversa con la IA"
    carros |o--o{ viajes : "asigna (opcional)"
    recordatorios |o--o{ eventos : "cumplido por (opcional)"
    eventos ||--o{ items : "trabajos o piezas"
    eventos ||--o{ fotos : "fotos"

    carros {
        TEXT id PK
        TEXT apodo
        INTEGER anio
        TEXT combustible
        TEXT color
        TEXT referencia_consumo_id
        INTEGER creado_ms
    }
    recordatorios {
        TEXT id PK
        TEXT carro_id FK
        TEXT titulo
        INTEGER cada_dias
        INTEGER cada_km
        TEXT fecha
        INTEGER desde_km
        INTEGER activo
    }
    eventos {
        TEXT id PK
        TEXT carro_id FK
        TEXT tipo
        TEXT fecha
        INTEGER odometro_km
        INTEGER costo_centavos
        REAL litros
        INTEGER tanque_lleno
        TEXT recordatorio_id FK
    }
    items {
        TEXT id PK
        TEXT evento_id FK
        TEXT descripcion
        INTEGER costo_centavos
    }
    fotos {
        TEXT id PK
        TEXT evento_id FK
        TEXT archivo
    }
    mensajes_ia {
        TEXT id PK
        TEXT carro_id FK
        TEXT rol
        TEXT texto
    }
    viajes {
        TEXT id PK
        INTEGER inicio_ms
        TEXT resumen
        TEXT carro_id FK
    }
    ajustes {
        TEXT clave PK
        TEXT valor
    }
```

## 2. Cómo se guarda

| Aspecto | Cómo funciona | Fuente |
|---|---|---|
| Apertura | `SQLiteProvider` abre `garaje.db` y llama a `iniciarDatos` como `onInit`. La migración corre al abrir la app. | [_layout.tsx:37](../../movil/src/app/_layout.tsx) |
| Claves foráneas | `PRAGMA foreign_keys = ON` en cada conexión. SQLite las apaga por defecto; sin esto no hay borrado en cascada. | [garaje.ts:132-133](../../movil/src/datos/garaje.ts) |
| Versión | `PRAGMA user_version` guarda la última migración aplicada. | [garaje.ts:134](../../movil/src/datos/garaje.ts) |
| Transacciones | Cada migración corre en su transacción y termina con `PRAGMA user_version = n + 1`. Si falla, no queda a medias. | [garaje.ts:136-139](../../movil/src/datos/garaje.ts) |
| Base más nueva que la app | Si `user_version` es mayor que 7, `iniciarDatos` lanza «Versión de historial incompatible». | [garaje.ts:135](../../movil/src/datos/garaje.ts) |
| Fotos | Archivos en `Paths.document/garaje-fotos/`. La base guarda solo el nombre `UUID.ext`. | [fotos.ts:5](../../movil/src/fotos.ts), [bitacora.ts:37](../../movil/src/datos/bitacora.ts) |
| Borrado | La base borra las filas en cascada. `borrarCarro` y `borrarEvento` devuelven los nombres de archivo para que la app borre las fotos del disco. | [bitacora.ts:263-286](../../movil/src/datos/bitacora.ts) |
| Copia temporal | La copia se valida y migra en una base `:memory:` antes de tocar `garaje.db`. | [copias-archivos.ts:30](../../movil/src/copias-archivos.ts) |
| Ajustes | Tabla `ajustes` (clave y valor): `ultima_copia` y `copia_previa`. | [tus-datos.tsx:56](../../movil/src/app/tus-datos.tsx), [copia.ts:129-150](../../movil/src/datos/copia.ts) |
| Avisos del teléfono | Los ids ya programados y la tarjeta «ahora no» se guardan en `expo-sqlite/kv-store`, fuera de `ajustes`. | [avisos-telefono.ts:15-16, 67-77](../../movil/src/avisos-telefono.ts) |

## 3. Unidades

| Dato | Columna o campo | Tipo SQL | Unidad | Nota |
|---|---|---|---|---|
| Dinero | `eventos.costo_centavos`, `items.costo_centavos` | INTEGER | centavos enteros, ≥ 0 | Se muestra con `dinero(5700)` = `$57.00` ([bitacora.ts:51](../../movil/src/datos/bitacora.ts)). |
| Kilometraje del tablero | `eventos.odometro_km` | INTEGER | km, ≥ 0 | Ejemplo del fixture de pruebas: 44990 se muestra como 44,990 km. |
| Intervalo por km | `recordatorios.cada_km`, `recordatorios.desde_km` | INTEGER | km | Ejemplo del fixture: cada 5,000 km desde 44,000. |
| Intervalo por días | `recordatorios.cada_dias` | INTEGER | días, > 0 | Sin ejemplo en el fixture. |
| Combustible | `eventos.litros` | REAL | litros, > 0 | Solo en `tipo = 'combustible'`. |
| Consumo guardado (legado) | `carros.km_litro_estimado` | REAL | km por litro, > 0 | Ver sección 7: ningún código lo escribe. |
| Fecha de evento o aviso | `fecha` | TEXT | `AAAA-MM-DD`, día local | Se valida con `GLOB` y, en la app, con `z.iso.date()`. |
| Momento de creación | `creado_ms`, `viajes.inicio_ms` | INTEGER | epoch en milisegundos | Se obtiene con `Date.now()`. |
| Año del carro | `carros.anio` | INTEGER | año, entre 1900 y 2100 | |
| Encuadre de foto | `carros.foto_encuadre` | TEXT | JSON `{escala 1–4, x −1…1, y −1…1}` | Validado en [bitacora.ts:189](../../movil/src/datos/bitacora.ts). |
| Distancia de viaje | Solo dentro de `viajes.resumen` (JSON) | — | metros | Ver sección 5. |

## 4. Tablas

### 4.1 `carros`

| Columna | Tipo | Restricciones | Desde |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY, NOT NULL | v2 |
| `apodo` | TEXT | NOT NULL. `length(trim(apodo))` entre 1 y 40 | v2 |
| `marca` | TEXT | Sin restricción | v2 |
| `modelo` | TEXT | Sin restricción | v2 |
| `anio` | INTEGER | Entre 1900 y 2100, o NULL | v2 |
| `motor` | TEXT | Texto libre | v2 |
| `combustible` | TEXT | NOT NULL, `DEFAULT 'gasolina'`. IN (`gasolina`, `diesel`, `hibrido`, `electrico`) | v2 |
| `km_litro_estimado` | REAL | > 0, o NULL. Legado: se lee en [bitacora.ts:30](../../movil/src/datos/bitacora.ts) y ningún código lo escribe | v2 |
| `foto` | TEXT | Nombre de archivo en `garaje-fotos/`. Sin CHECK; la app valida el formato | v2 |
| `creado_ms` | INTEGER | NOT NULL | v2 |
| `color` | TEXT | NOT NULL, `DEFAULT 'plata'`. IN (`blanco`, `negro`, `plata`, `gris`, `rojo`, `azul`, `verde`, `amarillo`, `naranja`, `vino`, `beige`) | v3 |
| `carroceria` | TEXT | NULL, o IN (`sedan`, `suv`, `hatchback`, `pickup`, `coupe`, `convertible`, `mpv`, `familiar`) | v3 |
| `foto_encuadre` | TEXT | NULL, o `json_valid` | v4 |
| `transmision` | TEXT | NULL, o IN (65 valores): `manual`, `automatica`, `cvt`, `dct`, `e-cvt`, cada uno sin velocidades o con `-1` a `-12` | v5 |
| `traccion` | TEXT | NULL, o IN (`delantera`, `trasera`, `4x4`, `awd`) | v5 |
| `referencia_consumo_id` | TEXT | NULL, o longitud entre 1 y 120. Es el id de [consumo-referencias.json](../../movil/src/datos/consumo-referencias.json); no tiene clave foránea | v7 |

Relaciones: `carros` es padre de `recordatorios`, `eventos`, `mensajes_ia` y `viajes` (por `viajes.carro_id`). Todas con `ON DELETE CASCADE`.

### 4.2 `recordatorios`

| Columna | Tipo | Restricciones |
|---|---|---|
| `id` | TEXT | PRIMARY KEY, NOT NULL |
| `carro_id` | TEXT | NOT NULL. FK a `carros(id)`, `ON DELETE CASCADE` |
| `titulo` | TEXT | NOT NULL. Entre 1 y 60 caracteres, sin contar espacios de los extremos |
| `cada_dias` | INTEGER | NULL, o > 0 |
| `cada_km` | INTEGER | NULL, o > 0 |
| `fecha` | TEXT | NOT NULL. Forma `AAAA-MM-DD` |
| `desde_km` | INTEGER | NULL, o ≥ 0 |
| `activo` | INTEGER | NOT NULL, `DEFAULT 1`. IN (0, 1). La app solo lee `activo = 1` ([bitacora.ts:290](../../movil/src/datos/bitacora.ts)); ningún código escribe 0 hoy |
| `creado_ms` | INTEGER | NOT NULL |

Restricción de tabla: `cada_km IS NULL OR desde_km IS NOT NULL`.

Regla de uso: si el aviso tiene `cada_dias` o `cada_km`, es periódico y `fecha` y `desde_km` son el punto de partida. Si no tiene intervalo, es único y vence en `fecha` ([garaje.ts:44-45](../../movil/src/datos/garaje.ts), [garaje.ts:153-155](../../movil/src/datos/garaje.ts)).

### 4.3 `eventos`

Es la línea de tiempo única del carro: mantenimiento, reparación, combustible, lectura de tablero, falla y nota comparten la tabla.

| Columna | Tipo | Restricciones |
|---|---|---|
| `id` | TEXT | PRIMARY KEY, NOT NULL |
| `carro_id` | TEXT | NOT NULL. FK a `carros(id)`, `ON DELETE CASCADE` |
| `tipo` | TEXT | NOT NULL. IN (`mantenimiento`, `reparacion`, `combustible`, `odometro`, `falla`, `nota`) |
| `fecha` | TEXT | NOT NULL. Forma `AAAA-MM-DD` |
| `odometro_km` | INTEGER | NULL, o ≥ 0 |
| `costo_centavos` | INTEGER | NULL, o ≥ 0 |
| `titulo` | TEXT | NULL, o entre 1 y 80 caracteres |
| `notas` | TEXT | Sin restricción |
| `litros` | REAL | NULL, o > 0 |
| `tanque_lleno` | INTEGER | NULL, o IN (0, 1). En la app se llama `lleno` |
| `recordatorio_id` | TEXT | FK a `recordatorios(id)`, `ON DELETE SET NULL` |
| `creado_ms` | INTEGER | NOT NULL |

Restricciones de tabla:

- `tipo = 'combustible' OR (litros IS NULL AND tanque_lleno IS NULL)`: solo las cargas llevan litros y tanque lleno.
- `tipo <> 'odometro' OR odometro_km IS NOT NULL`: una lectura de tablero siempre trae km.

Índices: `eventos_por_carro (carro_id, fecha DESC, creado_ms DESC)` y `eventos_por_recordatorio (recordatorio_id, fecha DESC)`.

### 4.4 `items`

| Columna | Tipo | Restricciones |
|---|---|---|
| `id` | TEXT | PRIMARY KEY, NOT NULL. La app usa `${evento}-${indice}` ([bitacora.ts:254](../../movil/src/datos/bitacora.ts)) |
| `evento_id` | TEXT | NOT NULL. FK a `eventos(id)`, `ON DELETE CASCADE` |
| `descripcion` | TEXT | NOT NULL. Entre 1 y 80 caracteres |
| `costo_centavos` | INTEGER | NULL, o ≥ 0 |

Un trabajo o una pieza de un mantenimiento o reparación. Sin monto, el total del evento se toma de `eventos.costo_centavos`.

### 4.5 `fotos`

| Columna | Tipo | Restricciones |
|---|---|---|
| `id` | TEXT | PRIMARY KEY, NOT NULL. En la app es el mismo nombre del archivo ([bitacora.ts:258](../../movil/src/datos/bitacora.ts)) |
| `evento_id` | TEXT | NOT NULL. FK a `eventos(id)`, `ON DELETE CASCADE` |
| `archivo` | TEXT | NOT NULL. Sin CHECK. La app exige `^[a-f0-9-]{36}\.(jpg\|png\|webp\|heic\|gif\|avif)$` ([bitacora.ts:37](../../movil/src/datos/bitacora.ts)) |
| `creado_ms` | INTEGER | NOT NULL |

### 4.6 `mensajes_ia`

| Columna | Tipo | Restricciones |
|---|---|---|
| `id` | TEXT | PRIMARY KEY, NOT NULL |
| `carro_id` | TEXT | NOT NULL. FK a `carros(id)`, `ON DELETE CASCADE` |
| `rol` | TEXT | NOT NULL. IN (`persona`, `asistente`) |
| `texto` | TEXT | NOT NULL |
| `creado_ms` | INTEGER | NOT NULL |

Estado: **creada en la migración 2 y sin uso en la app.** Ningún flujo de la app la usa; [copia.ts:8](../../movil/src/datos/copia.ts) la recorre de forma genérica para exportar y restaurar. Solo las pruebas ([copia.test.mts:34](../../movil/pruebas/copia.test.mts), [copia.test.mts:68](../../movil/pruebas/copia.test.mts)) y el guion de QA [copias.cjs:20](../../movil/qa/copias.cjs) la llenan con datos ficticios.

### 4.7 `viajes`

| Columna | Tipo | Restricciones | Desde |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY, NOT NULL | v1 |
| `inicio_ms` | INTEGER | NOT NULL. Epoch en milisegundos | v1 |
| `resumen` | TEXT | NOT NULL. JSON que cumple `esquemaViaje` (sección 5) | v1 |
| `carro_id` | TEXT | NULL. FK a `carros(id)`, `ON DELETE CASCADE` | v2 |

Índice: `viajes_por_carro (carro_id, inicio_ms DESC)`. Los viajes de la versión 1 quedan sin carro (`carro_id` NULL) hasta que la persona lo asigne ([garaje.ts:102](../../movil/src/datos/garaje.ts)).

### 4.8 `ajustes`

| Columna | Tipo | Restricciones |
|---|---|---|
| `clave` | TEXT | PRIMARY KEY, NOT NULL |
| `valor` | TEXT | NOT NULL |

Claves en uso:

| Clave | Valor | Quién la escribe | ¿Viaja en la copia? |
|---|---|---|---|
| `ultima_copia` | Fecha ISO de la última copia exportada | [tus-datos.tsx:56](../../movil/src/app/tus-datos.tsx) | Sí ([copia.ts:52](../../movil/src/datos/copia.ts)) |
| `copia_previa` | Ruta local del ZIP para «Deshacer» | [copia.ts:150](../../movil/src/datos/copia.ts) | No. Es local a este teléfono |

## 5. JSON de viajes (`viajes.resumen`)

Fuente: `esquemaViaje` en [datos.ts](../../movil/src/rutas/datos.ts) (líneas 18 a 45). `guardarViaje` valida el objeto con `parse` antes de escribirlo ([datos.ts:68-78](../../movil/src/rutas/datos.ts)).

| Campo | Tipo | Regla | Unidad |
|---|---|---|---|
| `id` | UUID | Obligatorio | — |
| `nombre` | texto | Entre 1 y 65 caracteres, con trim | — |
| `inicioMs` | entero | Entre 1 y 8.64e15 | epoch ms |
| `fechaLocal` | fecha | Opcional | `AAAA-MM-DD` |
| `corteConsumo` | enum | Opcional: `inicio`, `dia-anterior`, `registro-manual` | — |
| `segundos` | entero | ≥ 0, o null | s |
| `metros` | número | ≥ 0, o null | m |
| `maximaKmh` | número | ≥ 0, o null | km/h |
| `origen` | enum | `gps` o `manual` | — |
| `parcial` | booleano | Si hubo huecos o saltos descartados | — |
| `kmLitro` | número | 0.1 a 1000, o null | km/L |
| `precioLitro` | número | 0.01 a 1000, o null | dólares por litro |
| `contexto` | objeto | Opcional, o null (ver abajo) | — |

Objeto `contexto`: `carroId` (texto), `apodo` (1 a 40), `combustible` (enum de cuatro valores), `consumo` (null, o `{tipo: "medido", desde, hasta}`, o `{tipo: "referencia", anio, version, mercado, ciclo, fuente, url}` con `url` https) y `carga` (null, o `{id, fecha}`).

Reglas cruzadas ([datos.ts:32-45](../../movil/src/rutas/datos.ts)):

1. `fechaLocal` y `corteConsumo` van juntos. `corteConsumo` distinto de `inicio` solo si `origen` es `manual`.
2. Las fechas de la carga y del consumo medido no pasan del corte: con `dia-anterior` deben ser menores que `fechaLocal`; en los demás casos, menores o iguales.
3. Si la clave `contexto` está presente y vale null, `kmLitro` y `precioLitro` son null. Si la clave no viene, esta regla no aplica.
4. Con `contexto`, `kmLitro` es null si no hay consumo y `precioLitro` es null si no hay carga. Un carro eléctrico no tiene ninguno de los dos.

Reglas de guardado ([datos.ts:70-76](../../movil/src/rutas/datos.ts)): el UPSERT reemplaza el resumen solo si `inicio_ms` coincide. Si el viaje trae la clave `contexto` (aunque sea null), el `carro_id` guardado también tiene que coincidir; si no la trae, cualquier carro sirve.

Cuidado con las unidades: `kmLitro` está en km por litro, pero la base guarda el costo en centavos y el JSON guarda `precioLitro` en dólares por litro (`carga.costo / 100 / carga.litros`, [combustible.ts:22](../../movil/src/rutas/combustible.ts)). Quien lea ambos debe convertir.

## 6. Lo que no se guarda: se calcula al leer

| Dato | Cálculo | Dónde |
|---|---|---|
| Kilometraje actual del tablero | Mayor `odometro_km` con fecha ≤ hoy | [panel.ts:7](../../movil/src/datos/panel.ts) `kmActual` |
| Kilometraje estimado | Lectura del tablero más los km de viajes posteriores al día de la lectura, redondeados. Es un estimado y se marca como tal | [panel.ts:16](../../movil/src/datos/panel.ts) `kmEstimado` |
| Odómetro sin filtro de fecha | Mayor `odometro_km` de todo el carro. `avisosVisibles` lo usa si no recibe `km` | [bitacora.ts:145](../../movil/src/datos/bitacora.ts) `odometroActual` |
| Gasto del mes | Suma de `costo_centavos` del mes hasta hoy. Marca `parcial` si falta un monto | [panel.ts:27](../../movil/src/datos/panel.ts) `gastoDelMes` |
| Consumo medido | Tramos entre dos cargas con tanque lleno, con los litros de todas las cargas del tramo | [panel.ts:102](../../movil/src/datos/panel.ts) `consumoDelCarro` |
| Consumo de referencia | Fila del catálogo confirmada en `referencia_consumo_id` | [consumo.ts:32](../../movil/src/datos/consumo.ts) `referenciaDe` |
| Precio por litro y costo por km | `costo / litros` de la última carga con monto; el costo por km divide ese precio entre el consumo | [panel.ts:138](../../movil/src/datos/panel.ts) `costoPorKm` |
| Próximo vencimiento | Último evento que cumplió el aviso más el intervalo | [garaje.ts:153](../../movil/src/datos/garaje.ts) `proximoAviso`, [panel.ts:40](../../movil/src/datos/panel.ts) `vencimientos` |

## 7. Reglas que la app impone y SQLite no

Probado con `INSERT` contra SQLite real (las siete migraciones aplicadas sobre una base en memoria). Cada fila es un intento y su resultado.

| Caso | ¿SQLite lo acepta? | Quién lo impone |
|---|---|---|
| `fecha` = `2026-13-45` | **Sí.** El CHECK solo valida la forma `AAAA-MM-DD`, no el calendario | `z.iso.date()` en [bitacora.ts:34](../../movil/src/datos/bitacora.ts), usado en [bitacora.ts:203](../../movil/src/datos/bitacora.ts) y [bitacora.ts:297](../../movil/src/datos/bitacora.ts) |
| `fecha` = `hoy` | No (CHECK `GLOB`) | SQLite |
| `tipo = 'odometro'` sin `odometro_km` | No (CHECK) | SQLite. La app pide los km antes |
| `tipo = 'combustible'` con `litros = 0` | No (CHECK `litros > 0`) | SQLite |
| `tipo = 'nota'` con litros | No (CHECK) | SQLite |
| `recordatorio_id` que no existe | No (FK) | SQLite |
| Dos filas en `ajustes` con la misma clave | No (PRIMARY KEY) | SQLite |
| `mensajes_ia.rol` = `sistema` | No (CHECK) | SQLite |
| `carros.combustible` = `gas` | No (CHECK) | SQLite |
| `recordatorios` con `cada_km` y sin `desde_km` | No (CHECK de tabla) | SQLite |
| Combustible con costo 0 | **Sí.** El CHECK permite `costo_centavos >= 0` | `guardarEvento` exige costo mayor que 0 en combustible ([bitacora.ts:208](../../movil/src/datos/bitacora.ts)) |
| Nota sin título ni notas | **Sí.** No hay CHECK | `guardarEvento` exige título o notas ([bitacora.ts:214-215](../../movil/src/datos/bitacora.ts)) |
| Evento de un carro apuntando a un recordatorio de otro | **Sí.** La FK solo mira `recordatorios(id)`; la base quedó con una fila cruzada | `guardarEvento` busca el recordatorio por `id` y `carro_id` ([bitacora.ts:228-232](../../movil/src/datos/bitacora.ts)). La copia lo rechaza al restaurar ([copia.ts:87](../../movil/src/datos/copia.ts)) |

Hay dos cosas sin uso en la app: la columna `carros.km_litro_estimado` (legado: se lee, pero ningún código de la app la escribe) y la tabla `mensajes_ia` (ningún flujo de la app la usa; `copia.ts` la recorre de forma genérica, ver 4.6).

## 8. Historia del esquema

Cada migración es aditiva: ninguna quita columnas ni tablas. El número de la versión es el `user_version` que queda al terminar la migración. Los `DROP` de las pruebas (`pruebas/encuadre.test.mts`, `pruebas/garaje.test.mts`) sirven para simular bases viejas; no son migraciones.

| Versión | Índice en `migraciones` | Qué agrega | Estado de las tablas al terminar |
|---|---|---|---|
| 1 | 0 | Tabla `viajes` con `id`, `inicio_ms` y `resumen`. Se crea con `IF NOT EXISTS`. | `viajes` (3 columnas) |
| 2 | 1 | El modelo de la bitácora: `carros` (10 columnas), `recordatorios`, `eventos`, `items`, `fotos` y `mensajes_ia`. Índices `eventos_por_carro` y `eventos_por_recordatorio`. Además `viajes.carro_id` con el índice `viajes_por_carro`. | 7 tablas. `carros` con 10 columnas |
| 3 | 2 | `carros.color` (por defecto `plata`) y `carros.carroceria`. | `carros` con 12 columnas |
| 4 | 3 | `carros.foto_encuadre`, JSON válido. | `carros` con 13 columnas |
| 5 | 4 | `carros.transmision` y `carros.traccion`. | `carros` con 15 columnas |
| 6 | 5 | Tabla `ajustes` (clave y valor). | 8 tablas |
| 7 | 6 | `carros.referencia_consumo_id`. | `carros` con 16 columnas |

Notas:

- La versión 2 es la de mayor alcance. El comentario de [garaje.ts:6](../../movil/src/datos/garaje.ts) la llama «versión 1» porque así se decidió el modelo; en el código, las tablas nacen con `user_version` 2.
- El esquema final de 7 versiones tiene 16 columnas en `carros`, 12 en `eventos`, 4 en `items`, 4 en `fotos`, 9 en `recordatorios`, 5 en `mensajes_ia`, 4 en `viajes` y 2 en `ajustes`. Se comprobó aplicando cada migración en una base temporal.

## 9. Tablas de `garaje.ts` contra este documento

Comprobación hecha con `grep` sobre [garaje.ts](../../movil/src/datos/garaje.ts):

| `CREATE TABLE` en garaje.ts | Sección de este documento |
|---|---|
| `carros` | 4.1 |
| `recordatorios` | 4.2 |
| `eventos` | 4.3 |
| `items` | 4.4 |
| `fotos` | 4.5 |
| `mensajes_ia` | 4.6 |
| `viajes` (`IF NOT EXISTS`) | 4.7 |
| `ajustes` | 4.8 |

Las ocho tablas aparecen en el documento. Los tres índices (`eventos_por_carro`, `eventos_por_recordatorio`, `viajes_por_carro`) aparecen en las secciones 4.3 y 4.7.
