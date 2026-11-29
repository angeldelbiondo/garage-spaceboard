# Pintura de referencia

La muestra cambia de inmediato al tocar un color. Tesla documenta el cambio de color para la representación del carro y Porsche lo deja aplicar en la vista previa de un vehículo configurado. En Garaje se cambia el aspecto de la foto de referencia para ayudar a reconocer el carro. El resultado se identifica como **Pintura simulada**. [Manual de Tesla](https://www.tesla.com/ownersmanual/model3/es_mx/GUID-79A49D40-A028-435B-A7F6-8E48846AB9E9.html) · [Porsche Newsroom](https://newsroom.porsche.com/es_ES/tecnologia/2019/es-porsche-augmented-reality-visualizer-app-configurador.html)

El piloto cubre Mazda CX-5, Kia Rio y Hyundai Tucson con los once colores del selector. Las 33 variantes suman 1,012,030 bytes, entre 26,044 y 34,640 por imagen. Las otras 58 referencias conservan el archivo original. El Grand I10 se queda con su original después de que la prueba mostró restos visibles del rojo original en los bordes. Si falla la variante, se muestra la original con el rótulo correspondiente. Si también falla la original, aparece la ilustración. Una foto personal tiene prioridad y queda intacta al cambiar de color. Solo se guarda el color del carro y las variantes funcionan sin conexión.

La máscara de cada foto se fija en píxeles sobre el WebP original y se enlaza a su SHA-256. En `pinturas.json`, los paneles recogen pintura visible y las reservas preservan vidrio, luces, matrícula y otros detalles. `pintar.py` suaviza el borde según el color original y conserva diferencias de luz en cada panel. Las variantes WebP reutilizan el mismo sistema de carga de imágenes que Garaje ya usa en iOS, Android y web. El proceso no cambia los archivos originales.

Desde la raíz, con el entorno Python de [fotos](README.md):

```powershell
$python = './test-results/venv-fotos/Scripts/python.exe'
& $python -B movil/scripts/fotos/pintar.py
```

Las hojas en `test-results/pintura/` muestran los originales y las once variantes sobre ambos fondos. Usa `--solo mazda-cx-5` para revisar un modelo. Comprueba los bordes con blanco y negro, reflejos con colores brillantes y la lectura de ruedas y luces en fondo oscuro. Tras revisar, ejecuta el mismo comando con `--incorporar` para generar los recursos y los créditos. Si se reemplaza una foto, revisa primero su nueva máscara. Cuando retires un modelo de la lista, elimina sus WebP derivados al regenerar.

Desde `movil/`, con Metro y el entorno de [QA](../../README.md):

```powershell
node qa/pinturas.cjs
node qa/pinturas.cjs ../test-results/pinturas-dark dark
```

El guion recorre las once muestras, alta, guardado, Garaje, Ficha, edición y recarga. También comprueba la prioridad de foto personal, la recuperación cuando falla una variante y un modelo sin máscara. `QA_BASE_URL` indica el Metro usado y `QA_CHROMIUM_CHANNEL` permite elegir Chrome o Edge.
