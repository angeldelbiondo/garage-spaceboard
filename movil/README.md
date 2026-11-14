# Primer corte móvil de Garage Spaceboard

La pantalla Rutas permite explorar un ejemplo, capturar un viaje en primer plano o anotarlo a mano. Guarda y edita resúmenes en SQLite. Abre el [plan del ciclo](../PLAN-INICIO.md) para ver el orden y los criterios de prueba.

## Abrir en Windows

1. Desde el repo, ejecuta `cd movil` y `npm ci`. Se comprobó Node 24.11.1 con npm 11.6.2. El lockfile fija las versiones.
2. Ejecuta `npm run web -- --localhost --port 8766` y abre [Rutas](http://localhost:8766/rutas).
3. En **Ver un ejemplo**, revisa los 24 km, 31 minutos y $2.20 estimados. Prueba un registro manual para comprobar persistencia. La vista de Windows usa SQLite WASM con las cabeceras que configura Metro.

## Abrir en iPhone

1. Instala una versión de Expo Go compatible con SDK 58. Conecta el iPhone y la PC a la misma red.
2. Desde `movil/`, ejecuta `npm start -- --lan`. Escanea el QR de Metro con el iPhone y abre **Rutas**. El enlace a localhost de Windows se usa solo para revisar en esa máquina.
3. Ejecuta la etapa 1 del plan con datos ficticios primero. El diálogo de permisos de Expo Go pertenece a su cliente. Una compilación propia es necesaria para verificar el texto de permiso de Garage Spaceboard y para ensayar el segundo plano. [Expo Go](https://docs.expo.dev/get-started/start-developing/) · [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

En `+ Registrar`, el corte móvil ofrece viaje manual o con GPS. Los otros registros siguen disponibles en el [prototipo original](../prototipo/index.html). Todavía falta migrar esos flujos. Cada entorno guarda su historial local.

## Verificación

```powershell
npm run tipos
npm test
npx expo install --check
npx expo-doctor
npx expo export --platform ios --output-dir dist/ios
npx expo export --platform android --output-dir dist/android
```

Las pruebas cubren cálculo de combustible, validación de muestras GPS y el contrato de escritura/edición en SQLite. Las exportaciones son paquetes JS para cada plataforma. La prueba de instalación y uso físico sigue en la etapa 1.

Dependencias de este corte: Expo Router para la navegación, SQLite para los resúmenes, Location para GPS explícito, Zod para validar registros, Expo Crypto para identificadores, Expo Font/Image y Lucide para la UI existente. React Native Web y Metro Runtime permiten revisar en Windows. La ilustración y Nunito se copiaron a los recursos de la app para que Metro pueda empacarlos. Se conserva el aviso OFL de la fuente.

La auditoría npm del 14 de noviembre reportó un aviso moderado de `minimatch` en `@expo/fingerprint`, propagado a tres paquetes del árbol. La corrección publicada exige un cambio de versión mayor fuera del rango declarado por Fingerprint. Se conserva el SDK compatible y queda pendiente reevaluar el parche del proveedor antes de distribuir. [Aviso](https://github.com/advisories/GHSA-g3hv-75wg-m249)
