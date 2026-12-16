# Criterios de aceptación — Garage Spaceboard

Estado al 14 dic 2026. Cada criterio está en formato Dado/Cuando/Entonces y cita la prueba que lo demuestra: el título exacto de un test de `movil/pruebas/*.test.mts` o el guion de `movil/qa/*.cjs`. Las reglas de negocio que sustentan cada criterio están en [business-rules.md](business-rules.md) (BR-01…BR-52).

Convenciones:
- **Prueba unitaria**: `node --test` sobre `movil/pruebas/`. Se nombra el archivo y el título.
- **Guion QA**: Playwright contra Metro (`QA_BASE_URL`), orquestado por `movil/qa/todo.cjs`.
- **Manual**: no hay prueba automatizada. Se indica cómo revisarlo.

## 1. Garaje y Ficha

**CA-01 · Alta con km del tablero**
- **Dado** que no hay carros.
- **Cuando** se guarda un carro con los km que marca el tablero.
- **Entonces** el carro y su lectura quedan juntos. Si los km no son válidos (por ejemplo, -5), no queda ningún carro a medias.
- **Prueba:** `bitacora.test.mts` · «un carro nuevo guarda sus km de hoy junto con él, y cada registro pide lo que le da sentido»

**CA-02 · Color y forma de lista cerrada**
- **Dado** un carro en el alta o en edición.
- **Cuando** se guarda con un color fuera de la lista o con una forma inexistente.
- **Entonces** se rechaza con un mensaje que nombra el campo («Elige un color de la lista.», «Elige la forma del carro.»).
- **Prueba:** `bitacora.test.mts` · «un carro nuevo guarda sus km de hoy junto con él, y cada registro pide lo que le da sentido»; `garaje.test.mts` · «v3 conserva carros y registros de v2 y restringe color y carrocería»

**CA-03 · Foto propia y encuadre acotado**
- **Dado** un carro con foto propia.
- **Cuando** se ajusta el encuadre con valores fuera de rango.
- **Entonces** el zoom queda entre 1 y 4, la posición entre -1 y 1, y el encuadre persiste sin cambiar otros datos.
- **Prueba:** `encuadre.test.mts` · «encuadre sin zoom centrado, zoom 1–4 y posiciones acotadas incluso con datos inválidos»; «v4 conserva foto, pintura, carrocería y registros de v3; el encuadre persiste sin cambiar otros datos»

**CA-04 · Migraciones sin pérdida**
- **Dado** una base con versión anterior y carros con registros.
- **Cuando** la app abre la base.
- **Entonces** conserva carros y registros, y la base queda en la versión 7.
- **Prueba:** `garaje.test.mts` · «la versión 2 conserva los viajes de la versión 1 y borra en cascada» (comprueba `user_version` 7); «v3 conserva carros y registros de v2 y restringe color y carrocería»; `especificaciones.test.mts` · «v5 conserva todo el carro y sus registros de v4, permite null y restringe caja/tracción»

**CA-05 · «Te toca» con el vencimiento más próximo**
- **Dado** un carro con recordatorios por km o por fecha.
- **Cuando** se abre la Ficha.
- **Entonces** «Te toca» muestra el vencimiento más próximo con lo que falta, calculado con el km que se le pase. Sin avisos, la acción abre el formulario de recordatorio; esa acción no tiene prueba propia.
- **Prueba:** `panel.test.mts` · «proximoVencimiento usa el km que le pasen para calcular cuánto falta»; «vencimientos por km, fecha, ambos, cumplidos y sin lectura; progreso acotado»

**CA-06 · Ausencia frente a cero**
- **Dado** un carro sin registros o sin lectura del tablero.
- **Cuando** se muestra su resumen.
- **Entonces** dice qué falta y no muestra ceros ni inventa un km.
- **Prueba:** `hoja-de-vida.test.mts` · «un carro sin registros dice qué falta en vez de mostrar ceros»; `panel.test.mts` · «panel vacío, lectura real, cero conocido, mes local y gastos parciales sin duplicar trabajos»

**CA-07 · Mismo km estimado en Garaje y Ficha**
- **Dado** una lectura real de 44,990 km el 25 dic y dos viajes posteriores de 24 km y 6 km, con meta en 45,000 km.
- **Cuando** se abren Garaje y Ficha.
- **Entonces** ambos muestran ≈ 45,020 km y «Ya toca (estimado)».
- **Prueba:** guion `movil/qa/servicio-estimado.cjs`

**CA-08 · Búsqueda de carros en el catálogo**
- **Dado** el catálogo de marcas y modelos incluido en la app.
- **Cuando** el usuario busca un modelo por nombre o alias.
- **Entonces** lo encuentra, y las siglas de las marcas populares no se repiten.
- **Prueba:** `vehiculos.test.mts` · «el catálogo trae las marcas populares y encuentra modelos por nombre o alias»; «las siglas de las marcas populares no se repiten y distinguen las parecidas»; «el paquete es compacto, sin nombres repetidos y conserva la cobertura china»

**CA-09 · Especificaciones por generación**
- **Dado** un modelo con especificaciones cargadas.
- **Cuando** se consulta la marca pedida, o se escribe un nombre manual.
- **Entonces** el cargador consulta solo la marca pedida y admite nombres manuales.
- **Prueba:** `especificaciones.test.mts` · «el cargador consulta la marca pedida y admite nombres manuales sin ejecutar propiedades heredadas»; «las fuentes corresponden al mismo modelo y el piloto tiene al menos 80 % de cobertura»

**CA-10 · Contraste en tema claro y oscuro**
- **Dado** el modo claro o el oscuro del teléfono.
- **Cuando** se ven la Ficha y los colores de cada universo.
- **Entonces** el texto, los rótulos, las acciones y los iconos superan 4.5:1.
- **Prueba:** `tema.test.mts` · «claro y oscuro tienen los mismos tonos y todo texto se lee»; «Ficha adulta: texto, rótulos, acciones e iconos de cada universo superan 4.5:1»

**CA-11 · Recorrido visual sin datos y con historia**
- **Dado** la app sin datos y luego un garaje de ejemplo restaurado desde una copia.
- **Cuando** se recorren las pantallas a 390 px.
- **Entonces** pasan las aserciones del recorrido (por ejemplo, el aviso de carga repetida y el campo de costo por trabajo) y se guardan las capturas.
- **Prueba:** guion `movil/qa/recorrido.cjs`

## 2. Registrar combustible y mantenimiento

**CA-12 · Carga repetida en dos toques desde Garaje**
- **Dado** un carro con una carga anterior que tiene monto y litros.
- **Cuando** se toca «Cargar combustible» y después el acceso de confirmación.
- **Entonces** el formulario abre con 1 toque y la carga se guarda con 2 toques, con el monto y los litros del último recibo del mismo carro.
- **Prueba:** guion `movil/qa/carga-rapida.cjs` (contador de toques igual a 1 y a 2); `bitacora.test.mts` · «el atajo sugiere el último recibo elegible del mismo carro y no arrastra los datos del tramo»

**CA-13 · Carga desde Registrar en tres toques**
- **Dado** el menú Registrar con varios carros.
- **Cuando** se elige Combustible de un carro y se confirma la carga repetida.
- **Entonces** el formulario abre con 2 toques y se guarda con 3.
- **Prueba:** guion `movil/qa/carga-rapida.cjs` (contador igual a 2 y a 3)

**CA-14 · Primer recibo solo con monto**
- **Dado** un carro sin cargas previas.
- **Cuando** se guarda el formulario sin monto y después con $11.00.
- **Entonces** sin monto se rechaza con «Escribe cuánto pagaste, en dólares.»; con $11.00 se registra sin litros (el guion no comprueba el kilometraje de ese recibo).
- **Prueba:** guion `movil/qa/carga-rapida.cjs`; `bitacora.test.mts` · «monto parcial, fechas reales y recordatorios por fecha, km, ambos y únicos»

**CA-15 · Borrador descartado sin registrar**
- **Dado** un formulario de combustible con cambios sin guardar.
- **Cuando** se vuelve atrás y se elige «Salir sin guardar».
- **Entonces** no se registra nada y la sugerencia de carga repetida desaparece al editar.
- **Prueba:** guion `movil/qa/carga-rapida.cjs` (el conteo de registros nuevos no incluye el borrador)

**CA-16 · Mantenimiento con trabajos y total**
- **Dado** un servicio que se está anotando.
- **Cuando** se guarda sin trabajos y después con dos trabajos y su costo.
- **Entonces** sin trabajos se rechaza con «Agrega al menos un trabajo que le hicieron.»; con dos, el total es la suma y el recordatorio por km se cumple. Editar el servicio no duplica la fila.
- **Prueba:** `bitacora.test.mts` · «un carro nuevo guarda sus km de hoy junto con él, y cada registro pide lo que le da sentido»; «un servicio con dos trabajos cumple su recordatorio y se edita sin mezclarse con otro carro»

**CA-17 · Una casilla o un costo por trabajo**
- **Dado** un registro de mantenimiento.
- **Cuando** tiene un solo trabajo, y cuando tiene dos.
- **Entonces** con uno hay una sola casilla de dinero; con dos, un costo por cada trabajo.
- **Prueba:** guion `movil/qa/recorrido.cjs` (cuenta los campos «Costo de … en dólares»: 0 con un trabajo, 2 con dos)

**CA-18 · Precio anterior al anotar un trabajo**
- **Dado** un trabajo ya anotado en el mismo carro.
- **Cuando** se anota el mismo trabajo otra vez.
- **Entonces** aparece «La última vez: …» con su costo. Un trabajo sin historial no muestra esa línea. Otros carros y el registro en edición no cuentan.
- **Prueba:** guion `movil/qa/historial.cjs` (T5); `bitacora.test.mts` · «preciosAnteriores da el último costo de cada trabajo del mismo carro, sin el evento en edición»; «preciosAnteriores trae el total del servicio para dar contexto al precio de un trabajo»

**CA-19 · Un error no pierde lo anotado**
- **Dado** un servicio con trabajos y monto guardados.
- **Cuando** la edición falla (en el caso de prueba, una foto repetida).
- **Entonces** trabajos y monto quedan como estaban antes de la edición.
- **Prueba:** `bitacora.test.mts` · «un servicio con dos trabajos cumple su recordatorio y se edita sin mezclarse con otro carro» (aserciones tras el error de foto)

**CA-20 · Mensajes claros de campo**
- **Dado** un registro de reparación sin título, o una fecha que no existe.
- **Cuando** se guarda.
- **Entonces** se rechaza con «Escribe qué se reparó.» o con «Elige una fecha válida.», sin perder lo escrito.
- **Prueba:** `bitacora.test.mts` · «un carro nuevo guarda sus km de hoy junto con él, y cada registro pide lo que le da sentido»; «monto parcial, fechas reales y recordatorios por fecha, km, ambos y únicos»

## 3. Recordatorios y avisos

**CA-21 · Aviso por km a 500 km de la meta**
- **Dado** un cambio de aceite cada 5,000 km con meta en 15,000 km.
- **Cuando** el carro marca 14,700 km.
- **Entonces** aparece «Cambio de aceite · Mi carro» con «Faltan 300 km para los 15,000 km.». Cuando marca 14,000 km, no hay aviso.
- **Prueba:** `notificaciones.test.mts` · «por km: avisa a 500 km o menos de la meta y dice si el km es estimado»

**CA-22 · El km estimado se dice en el aviso**
- **Dado** un km estimado de 15,200 con meta en 15,000 km.
- **Cuando** se genera el aviso.
- **Entonces** dice «Llegó a su meta de 15,000 km. Estimado con tus viajes.».
- **Prueba:** `notificaciones.test.mts` · «por km: avisa a 500 km o menos de la meta y dice si el km es estimado»

**CA-23 · Sin hecho, sin aviso**
- **Dado** un carro sin lectura de km, o un recordatorio único que ya se cumplió.
- **Cuando** se generan los avisos.
- **Entonces** no se genera ninguno.
- **Prueba:** `notificaciones.test.mts` · «sin hecho no hay aviso: sin km, o recordatorio único ya cumplido»

**CA-24 · Aviso por fecha, el día del vencimiento**
- **Dado** una placa que vence el 20 dic 2026, y hoy es 15 nov 2026.
- **Cuando** se generan los avisos.
- **Entonces** el aviso sale el 20 dic con «Vence el 20 dic 2026.». Si el vencimiento ya pasó (31 oct 2026), sale hoy con «Venció el 31 oct 2026.».
- **Prueba:** `notificaciones.test.mts` · «por fecha: el día del vencimiento, o hoy si ya venció»

**CA-25 · Envío a las 9:00 sin repetir**
- **Dado** un aviso del día.
- **Cuando** se planea a las 7:30 o a las 15:00.
- **Entonces** sale hoy a las 9:00 o mañana a las 9:00. El id no cambia de un día a otro, y un hecho ya programado no se vuelve a programar.
- **Prueba:** `notificaciones.test.mts` · «plan: id igual todos los días, una sola vez por hecho y nunca en una hora pasada»

**CA-26 · Ningún aviso usa frases de presión**
- **Dado** los tres avisos de ejemplo que usa la prueba.
- **Cuando** se generan.
- **Entonces** ninguno contiene una frase de `frasesProhibidas`, y cada uno declara su origen y nombra el carro. Límite: no cubre los títulos que escribe la persona (brecha 1 de business-rules.md).
- **Prueba:** `notificaciones.test.mts` · «cada aviso declara su origen, nombra el carro y no usa frases prohibidas»

**CA-27 · Un trámite vinculado deja de avisar**
- **Dado** un recordatorio único, como la renovación de la placa.
- **Cuando** se registra un mantenimiento vinculado a él.
- **Entonces** el aviso deja de generarse. Con un aceite cada 5,000 km, un servicio a 25,000 km vinculado deja el próximo vencimiento en 30,000 km.
- **Prueba:** `notificaciones.test.mts` · «sin hecho no hay aviso: sin km, o recordatorio único ya cumplido»; `garaje.test.mts` · «el próximo aviso parte del último cumplimiento y respeta fecha, km y avisos únicos»; `bitacora.test.mts` · «un servicio con dos trabajos cumple su recordatorio y se edita sin mezclarse con otro carro»

**CA-28 · Orden de vencimientos**
- **Dado** varios recordatorios de un carro.
- **Cuando** se listan.
- **Entonces** los vencidos van primero, luego por fecha próxima y por km.
- **Prueba:** `panel.test.mts` · «vencimientos por km, fecha, ambos, cumplidos y sin lectura; progreso acotado»

**CA-29 · Recordatorios usa el mismo km estimado**
- **Dado** la copia de ejemplo con viajes posteriores a la última lectura.
- **Cuando** se abre Recordatorios.
- **Entonces** usa el mismo km estimado que Garaje, marcado como «(estimado)».
- **Prueba:** guion `movil/qa/historial.cjs` (T4: «Recordatorios usa el mismo km estimado»)

**CA-30 · Permiso de avisos después del aviso real** *(manual)*
- **Dado** Android con el emulador `Garage_Spaceboard_API_36` y una copia con recordatorios.
- **Cuando** se toca «Activar avisos».
- **Entonces** el permiso se pide después de mostrar el aviso real que llegaría.
- **Prueba:** manual, según la sección «Avisos en el teléfono (Android)» de [movil/README.md](../../movil/README.md). En iOS no está verificado.

## 4. Rutas

**CA-31 · Un solo viaje al editar**
- **Dado** un viaje guardado.
- **Cuando** se edita la distancia a 13 km.
- **Entonces** sigue habiendo una sola entrada, y la base rechaza los datos inválidos.
- **Prueba:** `rutas.test.mts` · «SQLite conserva un solo viaje al editar y rechaza datos inválidos»; guion `movil/qa/rutas.cjs` (edición y reapertura tras restaurar)

**CA-32 · El costo usa entradas independientes**
- **Dado** un viaje con distancia, rendimiento y precio.
- **Cuando** se cambia uno de los tres.
- **Entonces** los otros dos se conservan.
- **Prueba:** `rutas.test.mts` · «el costo conserva la distancia, el rendimiento y el precio como entradas independientes»

**CA-33 · Medición GPS sin ruido**
- **Dado** lecturas con ruido, lecturas antiguas o imprecisas, y una interrupción.
- **Cuando** se mide el trayecto.
- **Entonces** las malas lecturas se descartan y el tramo interrumpido no se une con el anterior.
- **Prueba:** `rutas.test.mts` · «la medición descarta ruido, lecturas antiguas e imprecisas y no une una interrupción»; «GPS congela el recibo anterior al arranque y excluye cargas pasadas anotadas después; manual de hoy usa lo disponible al abrir». Guion `movil/qa/rutas.cjs` (GPS simulado; si se niega el permiso, pasa a manual)

**CA-34 · Precio del viaje al inicio**
- **Dado** un viaje con precio y rendimiento.
- **Cuando** se calcula su costo.
- **Entonces** usa su último precio completo y un rendimiento fiable, y conserva las fuentes.
- **Prueba:** `rutas.test.mts` · «un viaje usa su último precio completo y rendimiento fiable al inicio, conserva las fuentes y sigue al carro al borrarlo» (el título también cubre qué pasa al borrar el carro)

**CA-35 · Semana panameña que cruza el año**
- **Dado** una fecha guardada en el cruce de año (31 dic y 2 ene).
- **Cuando** se muestra la semana.
- **Entonces** la semana va de lunes a domingo y la fecha no se corre por zona horaria.
- **Prueba:** `rutas-semanal.test.mts` · «la semana panameña cruza año y respeta la fecha guardada sin desplazarla por zona horaria»; guion `movil/qa/rutas-semanal.cjs` (fecha simulada que cruza de año)

**CA-36 · Total semanal con datos parciales**
- **Dado** una semana con métricas que tienen dato y otras que no.
- **Cuando** se suma.
- **Entonces** suma solo lo disponible; si falta un dato, lo explica y sugiere qué carro completar.
- **Prueba:** `rutas-semanal.test.mts` · «suma solo métricas disponibles, con parciales y céntimos del cálculo individual»; «Sin dato explica la causa y sugiere el carro a completar»

**CA-37 · Eléctrico sin referencia de gasolina**
- **Dado** un carro eléctrico con referencia confirmada.
- **Cuando** se calcula su consumo.
- **Entonces** no se consulta la referencia de gasolina.
- **Prueba:** `rutas.test.mts` · «referencia confirmada sin precio da litros, estimado legado del carro no se usa y eléctrico no consulta gasolina»

## 5. Consumo

**CA-38 · Consumo medido entre llenos**
- **Dado** tres cargas: 40 L con tanque lleno a 10,000 km, 20 L sin llenar a 10,200 km y 30 L con tanque lleno a 10,500 km.
- **Cuando** se calcula el consumo.
- **Entonces** es 10 L/100 km (10 km/L), medido entre el 1 y el 10 de noviembre.
- **Prueba:** `panel.test.mts` · «consumo de lleno a lleno suma parciales y corta tramos con datos insuficientes»

**CA-39 · Tramo sin datos suficientes**
- **Dado** la misma serie con una carga intermedia sin litros, o un tanque lleno sin km.
- **Cuando** se calcula el consumo.
- **Entonces** no hay consumo medido (null). No se inventa un valor.
- **Prueba:** `panel.test.mts` · «consumo de lleno a lleno suma parciales y corta tramos con datos insuficientes»

**CA-40 · Referencia solo con versión elegida**
- **Dado** un carro de 2.0 L con transmisión CVT y una referencia de 8 L/100 km.
- **Cuando** no hay versión elegida, o el motor o la transmisión no coinciden.
- **Entonces** no se muestra la referencia. Cuando la versión se elige y los datos coinciden, se muestra 8 L/100 km (12.5 km/L), marcado «estimado».
- **Prueba:** `panel.test.mts` · «la referencia exige versión elegida y datos compatibles, fuera de la medición»

**CA-41 · Catálogo de referencias válido**
- **Dado** el catálogo publicado en `movil/src/datos/consumo-referencias.ts`.
- **Cuando** se valida.
- **Entonces** los identificadores son únicos y cada fuente es HTTPS. Hay 58 filas: Canadá 40, México 12 y Australia 6.
- **Prueba:** `panel.test.mts` · «el catálogo publicado tiene identificadores únicos, versión, mercado, ciclo y fuente HTTPS». El conteo de 58 se verificó el 14 dic 2026; ninguna prueba lo fija.

**CA-42 · Costo por km**
- **Dado** dos cargas con litros, con precio de $1.20 por litro, y un consumo medido de 15 km/L.
- **Cuando** se calcula el costo por km.
- **Entonces** es de 8 centavos por km.
- **Prueba:** `panel.test.mts` · «costoPorKm usa el consumo y el precio por litro de la última carga con litros»

## 6. Copia y restauración

**CA-43 · Ida y vuelta completa**
- **Dado** un garaje con tablas y fotos.
- **Cuando** se guarda una copia y después se restaura.
- **Entonces** los conteos y los bytes de las fotos son iguales, y una foto compartida se guarda una sola vez.
- **Prueba:** `copia.test.mts` · «copia ida y vuelta: todas las tablas, foto compartida una sola vez y sus bytes»; guion `movil/qa/copias.cjs` (conteos iguales tras guardar)

**CA-44 · Reemplazar y Deshacer**
- **Dado** un garaje con datos previos.
- **Cuando** se restaura una copia y, después de recargar, se elige Deshacer.
- **Entonces** vuelven las tablas y las fotos previas.
- **Prueba:** `copia.test.mts` · «reemplazar otros datos y Deshacer devuelve tablas y fotos previas incluso con IDs coincidentes»; guion `movil/qa/copias.cjs` (conteos iguales tras deshacer)

**CA-45 · Reintentar descarga entrega el mismo ZIP**
- **Dado** una copia ya preparada.
- **Cuando** se toca «Reintentar descarga».
- **Entonces** se entrega exactamente el mismo archivo ZIP.
- **Prueba:** guion `movil/qa/copias.cjs` (`reintento.zip` es idéntico a `guardada.zip`)

**CA-46 · Archivo ajeno, de versión nueva o dañado**
- **Dado** un ZIP que no es de la app, un ZIP de una versión más nueva, o una copia con una foto alterada.
- **Cuando** se intenta restaurar.
- **Entonces** se rechaza con su mensaje («Este archivo no es una copia de Garage Spaceboard.»; «Esta copia viene de una versión más nueva. Actualiza la app y vuelve a intentar.»). Los datos y Deshacer quedan intactos.
- **Prueba:** `copia.test.mts` · «archivo ajeno, nuevo y dañado dejan datos y Deshacer intactos; CRC detecta foto alterada»; guion `movil/qa/copias.cjs` (archivo dañado: conteos iguales tras el error)

**CA-47 · Fallo a mitad de restauración**
- **Dado** un fallo después de borrar los datos actuales, o una colisión de nombres de foto.
- **Cuando** se restaura.
- **Entonces** todo se revierte y el garaje previo se conserva.
- **Prueba:** `copia.test.mts` · «fallo después de DELETE revierte todo; fallo de copia previa y colisión de foto conservan el garaje»

**CA-48 · Topes de exportación**
- **Dado** una copia con más entradas que el tope.
- **Cuando** se exporta.
- **Entonces** se rechaza antes de crear el archivo.
- **Prueba:** `copia.test.mts` · «el exportador rechaza el exceso de entradas antes de crear un archivo»

**CA-49 · Copias de esquemas antiguos**
- **Dado** una copia de esquema v1 o v2.
- **Cuando** se restaura.
- **Entonces** se migra sin inventar un carro y conserva su historia.
- **Prueba:** `copia.test.mts` · «v1 con viaje válido se migra sin inventar un carro»; «esquema v2 se migra con los mismos pasos de garaje.ts y conserva su historia»

**CA-50 · Exportaciones caducadas liberan cuota** *(parcial)*
- **Dado** exportaciones de más de 24 horas.
- **Cuando** se prepara otra copia.
- **Entonces** se limpian, salvo la que se ofrece para reintentar.
- **Prueba:** guion `movil/qa/copias.cjs` (tras liberar cuota, la copia sigue íntegra). El guion no inspecciona la lista de exportaciones.

## 7. Fotos y pinturas

**CA-51 · Crédito y licencia por foto**
- **Dado** un recurso local de foto.
- **Cuando** se revisa.
- **Entonces** tiene atribución, licencia abierta y pesa menos de 150 KB.
- **Prueba:** `fotos-modelos.test.mts` · «cada recurso local tiene atribución, licencia abierta y menos de 150 KB»

**CA-52 · Créditos desde la Ficha**
- **Dado** un carro con foto del catálogo.
- **Cuando** se abre «Créditos de la foto».
- **Entonces** se abre el enlace de la foto y el de su licencia.
- **Prueba:** guion `movil/qa/fotos.cjs` (`ultimoEnlaceQA`, con el enlace de la ficha y el de la licencia)

**CA-53 · Pintura elegida**
- **Dado** un carro con foto.
- **Cuando** se elige un color de pintura.
- **Entonces** el botón del color queda marcado (`aria-pressed`) y la vista de la foto propia no cambia.
- **Prueba:** guion `movil/qa/pinturas.cjs`; `fotos-modelos.test.mts` · «cada pintura tiene su recurso, está amarrada a la foto revisada y conserva una salida original»

**CA-54 · Selección de foto sin confundir modelos**
- **Dado** un modelo con nombres parecidos o alias.
- **Cuando** se elige su foto.
- **Entonces** el nombre es exacto, solo se publican fotos aprobadas y no se confunden modelos, marcas ni alias.
- **Prueba:** `fotos-modelos.test.mts` · «la selección usa nombres exactos y únicos del catálogo y solo publica fotos aprobadas»; «no confunde modelos, marcas, alias ni registros antiguos sin modelo»

**CA-55 · Contorno genérico sin foto** *(manual)*
- **Dado** un carro sin foto propia ni del catálogo.
- **Cuando** se abre la Ficha.
- **Entonces** aparece el contorno genérico, y las cifras siguen legibles sin ilustración.
- **Prueba:** manual en pantalla. No hay prueba automatizada del contorno.

## 8. Hoja de vida

**CA-56 · Contenido de la hoja**
- **Dado** un carro con servicios y una reparación.
- **Cuando** se comparte la hoja.
- **Entonces** lista los servicios y reparaciones con su costo, el km estimado, lo próximo y la aclaración «No es una inspección.».
- **Prueba:** `hoja-de-vida.test.mts` · «la hoja de vida lista servicios y reparaciones con km estimado, lo próximo y una aclaración honesta»; guion `movil/qa/historial.cjs` (T6)

**CA-57 · Carro sin registros**
- **Dado** un carro sin registros.
- **Cuando** se genera la hoja.
- **Entonces** dice qué falta, sin mostrar ceros.
- **Prueba:** `hoja-de-vida.test.mts` · «un carro sin registros dice qué falta en vez de mostrar ceros»

**CA-58 · La hoja por MCP es la misma que la de la app**
- **Dado** una copia con un carro, con un servicio y un km estimado.
- **Cuando** se llama a `hoja_de_vida`.
- **Entonces** devuelve el mismo texto que la app comparte, con «unos 30 km más en 1 viaje registrado en la app».
- **Prueba:** `mcp.test.mts` · «hoja_de_vida: historia del carro con sus datos, el tablero, el servicio y el total»

## 9. IA y MCP

**CA-59 · La pestaña IA no simula respuestas** *(manual)*
- **Dado** un carro activo.
- **Cuando** se abre la pestaña IA.
- **Entonces** dice que el asistente no está disponible y ofrece «Resumen para tu mecánico» y «Lo que le toca». Sin carro, ofrece «Agregar carro».
- **Prueba:** revisión de `movil/src/app/(pestanas)/ia.tsx`. El guion `movil/qa/recorrido.cjs` captura la pestaña, pero no comprueba su texto. Ver brecha 6 de business-rules.md.

**CA-60 · Listado de carros por MCP**
- **Dado** una copia con dos carros.
- **Cuando** se llama a `listar_carros`.
- **Entonces** nombra los dos carros con marca, año e id.
- **Prueba:** `mcp.test.mts` · «listar_carros: nombra los dos carros con marca, año e id»

**CA-61 · Listado sin carros por MCP**
- **Dado** una copia sin carros.
- **Cuando** se llama a `listar_carros`.
- **Entonces** lo dice y termina con la fecha de referencia.
- **Prueba:** `mcp.test.mts` · «listar_carros sin carros: lo dice y termina con la fecha de referencia»

**CA-62 · Resumen con km estimado**
- **Dado** un carro con lectura real y viajes posteriores.
- **Cuando** se llama a `resumen_del_carro`.
- **Entonces** muestra ≈ 45,020 km marcado como «estimado», con el tablero de 44,990 km como base. Con referencia de catálogo, muestra consumo y costo por km.
- **Prueba:** `mcp.test.mts` · «resumen_del_carro (uno): gasto, sin consumo ni costo medidos y próximo servicio»; «resumen_del_carro (tres): consumo y costo por km con la referencia del catálogo»

**CA-63 · Historial ordenado y con filtros**
- **Dado** registros de varias fechas y tipos.
- **Cuando** se llama a `historial` con filtros.
- **Entonces** los muestra del más reciente al más antiguo; filtra por tipo y por fechas; el rango es inclusivo; el tipo no distingue mayúsculas; con `limite` 1 lo dice.
- **Prueba:** `mcp.test.mts` · «historial: registros del más reciente al más antiguo, con su formato»; «historial: filtros por tipo, por fechas y carro sin registros»; «historial: el rango es inclusivo y el tipo no distingue mayúsculas»; «historial con limite 1: muestra el más reciente y lo dice»

**CA-64 · Entradas inválidas del historial**
- **Dado** la herramienta `historial`.
- **Cuando** se pide con un límite fuera de 1 a 200, o con un «desde» posterior al «hasta».
- **Entonces** responde con error de entrada, o con error recuperable.
- **Prueba:** `mcp.test.mts` · «historial: un límite fuera de 1 a 200 es error de entrada»; «historial: desde posterior a hasta es un error recuperable»

**CA-65 · Carro ambiguo o inexistente en MCP**
- **Dado** una copia con dos carros.
- **Cuando** se pide sin indicar carro, con un apodo que coincide con los dos, o con un carro que no existe.
- **Entonces** responde con un error recuperable y la lista de carros.
- **Prueba:** `mcp.test.mts` · «resumen_del_carro sin carro con dos carros: error recuperable que pide cuál»; «apodo ambiguo: error recuperable que lista los carros que coinciden con su id»; «carro inexistente: error recuperable con la lista de carros»

**CA-66 · Apodo sin importar espacios ni mayúsculas**
- **Dado** un carro con apodo «COROLLA qa».
- **Cuando** se pide con «  COROLLA qa ».
- **Entonces** elige el mismo carro.
- **Prueba:** `mcp.test.mts` · «apodo con espacios y mayúsculas: «  COROLLA qa » elige el mismo carro»

**CA-67 · Recordatorios por MCP**
- **Dado** un aviso ya vencido.
- **Cuando** se llama a `recordatorios`.
- **Entonces** muestra «Ya toca» y lo que falta, sin texto de relleno. Un carro sin recordatorios lo dice.
- **Prueba:** `mcp.test.mts` · «recordatorios: estado y lo que falta; carro sin recordatorios»; «vencido sin ruido: el estado va solo, sin «, faltan …», en recordatorios y en el próximo servicio»

**CA-68 · Precios anteriores por MCP**
- **Dado** trabajos con precio en el historial.
- **Cuando** se llama a `precios_anteriores`.
- **Entonces** muestra el último precio de cada trabajo, filtra por trabajo y dice cuándo un trabajo no tiene precio.
- **Prueba:** `mcp.test.mts` · «precios_anteriores: último precio por trabajo, filtro por trabajo y trabajo sin precio»

**CA-69 · Solo lectura**
- **Dado** la copia cargada en el servidor.
- **Cuando** se llaman las seis herramientas.
- **Entonces** los conteos y las tablas no cambian, y la base rechaza cualquier escritura.
- **Prueba:** `mcp.test.mts` · «solo lectura: los conteos y las tablas no cambian al llamar a las 6 herramientas»; «solo lectura por el motor: después de cargar la copia, la base rechaza escrituras»

**CA-70 · Copia inválida al arrancar el servidor**
- **Dado** un ZIP ajeno, o de versión nueva.
- **Cuando** se arranca el servidor MCP con ese archivo.
- **Entonces** rechaza la copia con su motivo.
- **Prueba:** `mcp.test.mts` · «copia ajena: cargarGaraje rechaza un ZIP que no es de Garage Spaceboard»; «copia ajena: datos.json de otra app da el mensaje «ajena»»; «copia de versión nueva: da el mensaje «nueva»»

**CA-71 · Cliente MCP real**
- **Dado** un ZIP de ejemplo.
- **Cuando** un cliente MCP (`StdioClientTransport`) arranca `movil/mcp/garaje-mcp.mts`.
- **Entonces** lista las seis herramientas.
- **Prueba:** `mcp.test.mts` · «proceso real: StdioClientTransport arranca el servidor con un ZIP y lista las 6 herramientas». Límite: no se probó con Claude Desktop ni con Claude Code.

## Tabla de cobertura

| Funcionalidad | Criterios | Pruebas unitarias | Guiones QA | Sin prueba automática |
|---|---|---|---|---|
| Garaje y Ficha | CA-01 a CA-11 | `bitacora`, `garaje`, `encuadre`, `especificaciones`, `panel`, `hoja-de-vida`, `vehiculos`, `tema` | `recorrido`, `servicio-estimado` | Contorno sin foto (CA-55); el look en pantalla |
| Registrar combustible y mantenimiento | CA-12 a CA-20 | `bitacora` | `carga-rapida`, `recorrido`, `historial` | Que la confirmación indique el destino (BR-25) |
| Recordatorios y avisos | CA-21 a CA-30 | `notificaciones`, `garaje`, `panel`, `bitacora` | `historial` (T4) | Permiso en iOS (CA-30); programación en el teléfono |
| Rutas | CA-31 a CA-37 | `rutas`, `rutas-semanal` | `rutas`, `rutas-semanal` | GPS con un iPhone real |
| Consumo | CA-38 a CA-42 | `panel` | `consumo` | Presentación de la referencia sin conexión |
| Copia y restauración | CA-43 a CA-50 | `copia`, `mcp` (copia ajena) | `copias` | Restauración en un teléfono real (desinstalar y reinstalar) |
| Fotos y pinturas | CA-51 a CA-55 | `fotos-modelos` | `fotos`, `pinturas` | Contorno genérico (CA-55) |
| Hoja de vida | CA-56 a CA-58 | `hoja-de-vida`, `mcp` | `historial` (T6) | Ninguno |
| IA y MCP | CA-59 a CA-71 | `mcp` | Ninguno propio para IA | IA (fase 6, sin construir); cliente MCP distinto de `StdioClientTransport` |

Las 112 pruebas unitarias se reparten en 15 archivos: 92 tests con nombre fijo y 20 generados en bucle por `limites-lint.test.mts` (verificado el 14 dic 2026).

## Cómo correr las pruebas

```powershell
cd movil
npm test                          # node --test pruebas/*.test.mts: 112 pruebas
npm run tipos                     # tsc --noEmit
npm run lint                      # eslint con el tope de avisos
npm --prefix qa ci                # una vez: dependencias de los guiones Playwright

npx expo start --port 8081        # Metro en otra terminal (8770 si es temporal)
$env:QA_BASE_URL = "http://localhost:8081"
npm run qa                        # 10 recorridos en orden; se detiene en el primero que falla
npm run qa -- dark                # tema oscuro donde aplica
node qa/carga-rapida.cjs light    # un guion suelto
```

Resultado verificado: `npm test` pasó 112 de 112 (14 dic 2026), con 0 fallos. `npm run qa` no se ejecutó en esta tarea porque necesita Metro y Chrome en marcha.

## Qué no está verificado

- **iPhone real.** Escanear el QR con Expo Go en iOS; permisos de fotos y de ubicación en iOS; el selector de fotos; VoiceOver; el texto dinámico de iOS; el área segura; el háptico; el movimiento reducido del sistema. [movil/FICHA-CARRO.md](../../movil/FICHA-CARRO.md) lo marca como «Pendiente físico».
- **Notificaciones en iOS.** No están verificadas. En Android se probaron con el emulador (`movil/README.md`). Las notificaciones push necesitan un dev build.
- **Desinstalación real.** Guardar la copia, borrar la app, reinstalar, importar y comparar conteos en un teléfono ([DISENO.md](../../DISENO.md) línea 32).
- **Hipótesis del hábito.** «tres registros en los primeros siete días anticipan abrir la app en la semana 3» no se ha medido. Se anotará en la prueba de TestFlight de la fase 3 de [PLAN-INICIO.md](../../PLAN-INICIO.md).
- **Look adulto en pantalla y con personas.** Las capturas de la Ficha están en `test-results/`, que Git ignora. No hay validación con usuarios.
- **Accesibilidad.** No hay auditoría automática: `axe-core` no está en `movil/package.json`.
- **Referencias de consumo en origen.** Se verificó el conteo del catálogo (58) y el formato de cada fila. No se revisaron de nuevo los CSV ni los PDF de las fuentes.
- **Copias grandes (resuelto el 15 dic 2026).** El servidor MCP lee el ZIP por partes desde el disco y descarta las fotos al cargar ([movil/MCP.md](../../movil/MCP.md)).
- **IA (fase 6).** No está construida. Solo existe la pestaña de vista previa.
