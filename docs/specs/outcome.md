# Garage Spaceboard · Outcome

**Estado del documento:** especificación de trabajo al 14 de diciembre de 2026.
**Propósito:** fijar el problema, la persona, el resultado esperado y los indicadores, separando lo que el repo demuestra de lo que sigue siendo hipótesis.

**Fuentes:**

- [Entrega del curso](../../entregables/universidad/entrega-proyecto-final.md) (leída, no editada).
- [README del proyecto](../../README.md), [investigación de producto](../../investigacion-app-carros.md) y [plan de inicio](../../PLAN-INICIO.md).
- Verificaciones del repo ejecutadas el 14 de diciembre de 2026 (sección 5).

**Leyenda:**

| Marca | Significado |
|---|---|
| **Hecho** | Verificable en el repo o en una fuente citada. |
| **Hipótesis** | Supuesto que hay que validar con personas. No se presenta como hallazgo. |
| **Previsto** | Está en el plan, no construido. |

## 1. Problema

| Afirmación | Tipo | Fuente |
|---|---|---|
| Quienes cuidan o modifican su carro tienen su información repartida entre recibos, fotos, mensajes y recuerdos. | Hipótesis | [Entrega, §1](../../entregables/universidad/entrega-proyecto-final.md) |
| Reconstruir el historial (qué se hizo, cuánto costó, qué toca después) toma tiempo y puede dejar datos importantes fuera. | Hipótesis | Entrega, §1 |
| El INEC registró 949,252 automóviles en circulación en 2024, de ellos 783,389 con placa particular. ADAP reportó 60,233 inscripciones de primer ingreso en 2025. | Hecho citado. Describe el parque y su renovación, no la demanda por la app. | [Investigación](../../investigacion-app-carros.md) |
| Varias apps ya cubren historial, mantenimiento, combustible y fotos, y algunas tienen español. | Hecho citado de la investigación de escritorio. No se probaron en iPhone. | [Investigación, tabla de referentes](../../investigacion-app-carros.md) |
| La necesidad no está validada con personas. | Hecho | [Investigación, «Evidencia pendiente»](../../investigacion-app-carros.md) |

## 2. Persona

Segmento de trabajo. Es una hipótesis, no una estimación del mercado.

| Segmento | Descripción | Muestra propuesta en la investigación |
|---|---|---|
| Dueño de carro de diario | Maneja a diario y le hizo un mantenimiento, reparación o modificación en los últimos 90 días. | 6 de 10 entrevistas |
| Aficionado | Tiene un carro de proyecto y cambia piezas. | 2 de 10 entrevistas |
| Dueño metódico | Lleva sus gastos con cuidado. | 2 de 10 entrevistas |

- **Hecho:** las entrevistas aún no se hicieron. La investigación lo dice en «Evidencia pendiente».
- **Hipótesis:** el apego al carro, la cantidad de eventos o el control del gasto explican mejor quién vuelve. El plan propone observarlo; no está probado.

## 3. Resultado esperado

La persona conserva en un solo historial privado la información de cada carro y, cuando la necesita, entiende con facilidad:

- qué mantenimiento, reparación, carga de combustible o viaje registró;
- cuándo ocurrió y cuánto costó;
- qué fotos y piezas pertenecen al evento;
- qué servicio tiene pendiente y qué datos lo sustentan;
- qué cifras son mediciones y cuáles son estimaciones.

**Primera experiencia de valor (meta, no resultado demostrado):** guardar un evento real del carro y volver a encontrarlo después con su fecha y su costo.

### 3.1 Cómo se traduce en el producto hoy

| Resultado | Dónde está en el código | Verificación automatizada | Pendiente |
|---|---|---|---|
| Registrar combustible, kilometraje, mantenimiento, reparación y recordatorio | `movil/src/registrar.tsx`, `movil/src/app/evento.tsx`, `movil/src/app/panel.tsx`, `movil/src/app/aviso.tsx` | `npm test` (158 pruebas); QA `qa/carga-rapida.cjs` | Comprobar con personas que lo encuentran sin ayuda |
| Historial por carro con fecha, km y costo | `movil/src/app/(pestanas)/index.tsx`, `movil/src/datos/bitacora.ts` | QA `qa/historial.cjs` | Ninguno técnico; falta uso real |
| Fotos del evento | `movil/src/fotos.ts`, `movil/src/app/encuadre.tsx` | QA `qa/fotos.cjs` | Selector de fotos y borrado de archivos en iPhone |
| Próximo servicio por fecha o km | `movil/src/app/(pestanas)/recordatorios.tsx`, `movil/src/datos/panel.ts` | QA `qa/servicio-estimado.cjs` | Avisos verificados en emulador Android; iPhone pendiente |
| Medido frente a estimado | `movil/src/datos/consumo.ts`, `movil/src/rutas/medicion.ts`, `movil/src/datos/consumo-referencias.json` | `pruebas/rutas.test.mts`; QA `qa/consumo.cjs` | Consumo de referencia; falta medir el propio carro en iPhone |
| Viajes en primer plano | `movil/src/app/(pestanas)/rutas.tsx`, `movil/src/app/viaje.tsx`, `movil/src/rutas/seguimiento.ts`, `movil/src/rutas/ubicacion.ts` | QA `qa/rutas.cjs` (GPS simulado) | GPS real en dispositivo |
| Copia y restauración | `movil/src/app/tus-datos.tsx`, `movil/src/datos/copia.ts`, `movil/src/datos/copia-zip.ts` | `pruebas/copia.test.mts`; QA `qa/copias.cjs` | Restaurar en un teléfono distinto (el plan lo exige antes de invitar a nadie) |

## 4. Indicadores

### 4.1 Indicadores de producto

Ninguno está medido. No hay resultados de personas en el repo.

| Indicador | Qué observa | Umbral | Estado |
|---|---|---|---|
| Registro sin ayuda | La persona registra un evento real de su carro sin ayuda. | 7 de 10 completan un registro sin ayuda y 5 de 10 aceptan llevar un registro real a una beta. Son umbrales internos sugeridos, no una encuesta representativa ([investigación, paso 2](../../investigacion-app-carros.md)). | Sin medir |
| Recuperación | Cierra y reabre la app, encuentra el evento y lo corrige sin crear un duplicado. | Sin umbral fijado; la entrega dice que se medirá | Sin medir |
| Tiempo al primer registro | Segundos desde abrir la app hasta confirmar. | Meta de 10 segundos para la carga rápida, en condiciones de prueba definidas (investigación) | Sin medir |
| Medido frente a estimado | La persona identifica qué cifra es estimada. | Sin umbral fijado | Sin medir |
| Exportar e importar | La persona completa el ciclo con su copia. | Sin umbral fijado | Sin medir |
| Segundo evento real | Quien tiene una segunda oportunidad registra un segundo evento de su carro. | Umbral inicial de la investigación: 8 personas con segunda oportunidad y 4 que lo registran, sobre 15 reclutadas | Sin medir; la beta no comenzó |
| Apertura en la semana 3 | Abre la app en la semana 3 sin que se lo pidan. | 4 de 8 probadores (plan, fase 3) | Sin medir; fase 3 pendiente |
| Hábito temprano | Tres registros en 7 días anticipan la apertura en la semana 3. | **Hipótesis**, no criterio de paso (plan, fase 3) | Sin medir |

### 4.2 Criterios técnicos

Se pueden comprobar sin personas.

| Criterio | Fuente | Estado al 14 de diciembre de 2026 |
|---|---|---|
| Guardar, borrar y restaurar deja los mismos conteos. | [Plan, fase 0](../../PLAN-INICIO.md) | Lo cubre `movil/qa/copias.cjs`. No se ejecutó en esta sesión (requiere Metro). |
| Pasar de 26 a unos 60 modelos con foto. | Plan, fase 0, punto 4 | **61 modelos** con foto en `movil/src/datos/fotos-modelos.ts`. |
| Los modelos con foto tienen consumo con fuente. | Plan, fase 0 | **26 de 61** tienen al menos una referencia en `movil/src/datos/consumo-referencias.json`. **35** no tienen. Ver duda 1. |
| Cada foto tiene máscara revisada o conserva su color. | Plan, fase 0 | **3 modelos** aparecen en `movil/src/datos/pinturas-modelos.ts` con máscara revisada. El resto no está en esa lista. |
| Cada estado vacío, de error o final ofrece una siguiente acción y una salida. | Plan, fase 0; `DISENO.md` | Sin auditoría de conjunto en el repo. Hay recorridos QA por pantalla. |
| Angel aprueba la Ficha en su iPhone. | Plan, fase 0 | Pendiente. |
| Al menos 90 % de los viajes detectados y distancia dentro de ±5 % del odómetro. | Plan, fase 1 | **Pospuesto** (requiere cuenta de Apple Developer, US$99). |
| Al menos 80 % de 20 frases reales quedan como registro correcto sin editar. | Plan, fase 6 | **Previsto**. No hay IA en la app. |

## 5. Estado al 14 de diciembre de 2026

### 5.1 Verificaciones ejecutadas para este documento

| Comprobación | Comando o fuente | Resultado |
|---|---|---|
| Tipos | `npm run tipos` en `movil/` | Sin errores (código de salida 0). |
| Lint | `npm run lint` en `movil/` | 0 errores y 41 avisos. El tope en `package.json` es 41. |
| Pruebas unitarias | `npm test` en `movil/` | 158 de 158 pasan (16 dic 2026). |
| Esquema SQLite | `movil/src/datos/garaje.ts` (lista `migraciones`) | 7 migraciones. La versión final es 7. |
| Herramientas MCP | `movil/mcp/garaje-mcp.mts` (`registerTool`) | 6 herramientas de solo lectura. |
| Recorridos QA | `movil/qa/todo.cjs` | 10 recorridos. **No se ejecutaron en esta sesión**; requieren Metro (`QA_BASE_URL`). |

**Discrepancias entre documentos y código** (se corrigen en la documentación, no en el código):

| Documento | Dice | El repo tiene |
|---|---|---|
| `movil/README.md` | «La app usa las tablas SQLite v5». | 7 migraciones (versión 7). |
| `PLAN-INICIO.md`, modelo de datos | «Versión 2 de SQLite». | Versión 7. |
| `PLAN-INICIO.md`, fase 0 | «26 modelos con foto». | 61 modelos con foto y 26 con consumo. |
| `DISENO.md`, sección del 13 de noviembre | Registrar incluye «Viaje». | Registrar incluye «Mantenimiento». El viaje vive en Rutas. |

### 5.2 Pantallas reales en `movil/src/app`

| Ruta | Pantalla | Qué hace hoy | Estado |
|---|---|---|---|
| Pestaña Garaje | `(pestanas)/index.tsx` | Mi garaje: carro activo, línea de tiempo, alta de carro. | Implementada |
| Pestaña Rutas | `(pestanas)/rutas.tsx` | Ejemplo, viaje en primer plano, registro a mano, resumen semanal. | Implementada. GPS real sin probar en iPhone. |
| Pestaña Recordatorios | `(pestanas)/recordatorios.tsx` | Próximo servicio por fecha y por km; activar avisos. | Implementada. Avisos verificados en emulador Android. |
| Pestaña IA | `(pestanas)/ia.tsx` | Sin asistente. Ofrece la hoja de vida para el mecánico y el acceso a recordatorios. | Parcial a propósito. No hay DeepSeek ni función en la nube. |
| Carro | `carro.tsx` | Alta y edición, una pregunta por pantalla. | Implementada |
| Ficha | `ficha.tsx` | Datos, últimos registros, Editar y Registrar. | Implementada. Look adulto pendiente de aprobación en iPhone. |
| Evento | `evento.tsx` | Detalle y edición de un registro, con fotos. | Implementada |
| Viaje | `viaje.tsx` | Detalle y edición de un viaje. | Implementada |
| Panel | `panel.tsx` | Anotar km y registrar mantenimiento. | Implementada |
| Nuevo recordatorio | `aviso.tsx` | Alta de recordatorio. | Implementada |
| Encuadre | `encuadre.tsx` | Encuadre de la foto del carro. | Implementada |
| Tus datos | `tus-datos.tsx` | Guardar copia y restaurar copia. | Implementada. Restauración en otro teléfono sin probar. |
| Acerca de los datos | `acerca-datos.tsx` | Atribución de VehiclesDB. | Implementada |
| Registrar (hoja) | `registrar.tsx` | Combustible, Kilometraje, Mantenimiento, Reparación y Recordatorio. Botón flotante sobre la barra. | Implementada |

### 5.3 Qué no está validado

| Área | Estado | Fuente |
|---|---|---|
| Con personas | Sin entrevistas, sin prueba de uso, sin beta. | [Investigación, «Evidencia pendiente»](../../investigacion-app-carros.md) |
| Uso real | Sin datos de uso. La analítica es una fase de lanzamiento y no está construida. | [Plan, alcance del lanzamiento](../../PLAN-INICIO.md) |
| iPhone | Falta escanear el QR, verificar permisos, el selector de fotos, la cortina de Registrar, un trayecto conocido y la persistencia tras cerrar. | [README de `movil/`](../../movil/README.md) |
| Android | Verificado en emulador Pixel 8, API 36, con Expo Go 58.0.5 (14 de noviembre). Avisos locales verificados el 11 de diciembre. | README de `movil/` |
| Web en Windows | Verificada en Edge a 390 × 844 (14 de noviembre). | README de `movil/` |

## 6. Límites conocidos del resultado

- **Datos solo en el teléfono.** Si la persona no guarda una copia, los registros y las fotos no se pueden recuperar. La entrega lo dice en su sección 2.
- **Consumo de referencia.** Las 58 referencias son de Canadá (40), México (12) y Australia (6) ([CONSUMO.md](../../movil/CONSUMO.md)). Pueden no corresponder a la versión vendida en Panamá. Solo 26 de 61 modelos con foto tienen referencia.
- **Catálogo de modelos.** La lista de marcas y modelos no indica popularidad en Panamá ([README de `movil/`](../../movil/README.md)).
- **Competencia.** La investigación reconoce solapamiento directo con varias promesas del brief, sobre todo en GarageHub. El diferencial se debe probar, no suponer.

## 7. Qué falta para decir que el resultado se logró

1. Aprobar la Ficha y comprobar el flujo principal en un iPhone real (fase 0).
2. Completar las entrevistas y medir el registro sin ayuda y la recuperación tras cerrar la app.
3. Restaurar una copia en un teléfono distinto antes de invitar a personas.
4. Hacer la prueba privada y medir si una persona registra un segundo evento cuando ocurre. La investigación lo llama «la prueba decisiva».

## 8. Dudas abiertas

1. **Criterio de consumo de fase 0.** El plan dice «los 26 modelos con foto tienen consumo», pero hoy hay 61 modelos con foto. ¿El criterio pasa a «todos los modelos con foto tienen referencia» o se acepta la fase como cumplida con 26?
2. **Tamaño de la prueba privada.** La investigación propone 15 personas en beta; el plan propone TestFlight con 5 a 8 conductores. ¿Cuál vale para la decisión?
3. **Fase 4 frente al código.** El plan ubica los avisos locales en la fase 4, pero `movil/src/avisos-telefono.ts` ya los implementa con `expo-notifications`. ¿Se considera adelantado o pendiente de criterio?
