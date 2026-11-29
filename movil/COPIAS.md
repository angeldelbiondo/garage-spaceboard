# Copias del garaje

En Android, la app lee el ZIP que concede el selector del sistema. En iOS, el selector pasa una copia en la caché de la app. El ZIP original de la persona queda en su ubicación. [Android Storage Access Framework](https://developer.android.com/training/data-storage/shared/documents-files) · [Expo DocumentPicker](https://docs.expo.dev/versions/latest/sdk/document-picker/)

La fecha de **Última preparación** corresponde al ZIP que la app generó. Después de compartir o solicitar la descarga, confirma que el archivo llegó al destino. Puedes reintentar con el mismo ZIP desde **Tus datos**. Al preparar otra copia se limpian las exportaciones de más de 24 horas, excepto la que se ofrece para reintentar. La copia local para **Deshacer** se mantiene aparte.

Desde `movil/`, con Metro y Chrome disponibles:

```powershell
npm ci
npm --prefix qa ci
node qa/copias.cjs
node qa/copias.cjs ../test-results/copias-dark dark
```

El guion usa un perfil temporal con archivos ficticios. Comprueba vista previa, Cancelar, Reemplazar, Deshacer después de recargar, archivos dañados, tamaños de pantalla de 320 y 390 px y que **Reintentar descarga** entregue exactamente el mismo ZIP. Usa `QA_BASE_URL` para indicar el puerto del Metro.
