# Primer corte móvil de Garage Spaceboard

La pantalla Rutas permite explorar un ejemplo, capturar un viaje en primer plano o anotarlo a mano. Guarda y edita resúmenes en SQLite. Abre el [plan del ciclo](../PLAN-INICIO.md) para ver el orden y los criterios de prueba.

Las [fotos de referencia del Garaje](scripts/fotos/README.md) vienen de Wikimedia Commons, con fondo eliminado, créditos e ilustraciones para los modelos sin foto. La guía incluye la selección, las hojas de revisión, el proceso reproducible y el recorrido de prueba. Falta probarlo en el iPhone de Angel.

Toca el carro en Mi garaje para abrir su [ficha](FICHA-CARRO.md): datos, últimos registros, Editar y Registrar. Puedes elegir una foto propia y ajustar su encuadre viendo el mismo héroe neutro. Cancelar conserva lo anterior; el archivo se guarda completo y se puede volver a encuadrar.

Tu historial trabaja para ti (2026-12-09):
- **Hoja de vida** («Compartir hoja de vida» en la Ficha): manda por WhatsApp o correo un texto con el km, lo próximo que toca y los servicios con su costo. Sirve para el mecánico o para un comprador, y aclara que no es una inspección.
- **Precio anterior:** al anotar un trabajo en el taller, ves cuánto pagaste la última vez por el mismo trabajo en ese carro.
- **Km estimado en todas partes:** Garaje, Ficha, Recordatorios y el detalle del servicio usan el mismo kilometraje estimado con viajes confirmados, marcado «≈ … (estimado)».

QA: `node qa/historial.cjs light|dark` y `node qa/servicio-estimado.cjs light|dark`.

## Abrir en un teléfono virtual en Windows

Se instaló el SDK de Android en `%LOCALAPPDATA%\Android\Sdk` con las [herramientas oficiales de línea de comandos](https://developer.android.com/studio#command-tools), reutilizando el JDK 22 del equipo. Para este preview bastan Platform Tools, Android Emulator y la imagen `system-images;android-36;google_apis;x86_64`. El dispositivo virtual se llama `Garage_Spaceboard_API_36` y usa el perfil Pixel 8. [Configuración de Expo](https://docs.expo.dev/workflow/android-studio-emulator/) · [Crear un AVD](https://developer.android.com/tools/avdmanager)

1. En PowerShell, arranca el teléfono virtual. El chequeo de aceleración devolvió `WHPX(10.0.26300) is installed and usable` en este equipo. [Aceleración del emulador](https://developer.android.com/studio/run/emulator-acceleration)

   ```powershell
   $sdk = "$env:LOCALAPPDATA\Android\Sdk"
   & "$sdk\emulator\emulator.exe" -accel-check
   & "$sdk\emulator\emulator.exe" -avd Garage_Spaceboard_API_36
   ```

2. En otra ventana, desde la raíz del repo, ejecuta los siguientes comandos. Si ya existe un Metro para este proyecto en el puerto 8081, usa su terminal. Con Android iniciado, pulsa **a** en Metro para abrir el proyecto e instalar Expo Go compatible si hace falta. [Expo CLI y Android](https://docs.expo.dev/workflow/android-studio-emulator/)

   ```powershell
   cd movil
   npm.cmd ci
   npx expo start --port 8081
   ```

3. Con el mouse, abre **Rutas → Ver un ejemplo** y comprueba 24 km, 31:00 y USD 2.20. Vuelve a **Rutas → + Registrar → A mano**. Guarda un viaje ficticio de 12.5 km y 20 minutos. En **Ver mis rutas** abre la fila, cambia la distancia a 13 km y comprueba que sigue habiendo una sola entrada.

Si Expo Go ya está instalado, puedes volver a abrir el enlace con el AVD y Metro en ejecución. Android Emulator usa `10.0.2.2` para llegar al localhost de Windows. [Red del emulador](https://developer.android.com/studio/run/emulator-networking-address)

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb -e shell am start -a android.intent.action.VIEW -d exp://10.0.2.2:8081 host.exp.exponent
```

## Abrir la vista web en Windows

1. Desde el repo, ejecuta `cd movil` y `npm ci`. Se comprobó Node 24.11.1 con npm 11.6.2. El lockfile fija las versiones.
2. Usa el mismo Metro de Expo Go: `npx expo start --port 8081`. Abre [la app](http://localhost:8081); no arranques otro servidor para la web.
3. En **Ver un ejemplo**, revisa los 24 km, 31 minutos y $2.20 estimados. Prueba un registro manual para comprobar persistencia. La vista de Windows usa SQLite WASM con las cabeceras que configura Metro.

## Abrir en iPhone

1. Instala o actualiza Expo Go. La ficha de Panamá lista la versión 58.0.5 con soporte para SDK 58. Conecta el iPhone y la PC a la misma red. [App Store Panamá](https://apps.apple.com/pa/app/expo-go/id982107779)
2. Usa el mismo QR del Metro en 8081. Si está cerrado, desde `movil/` ejecuta `npx expo start --port 8081`; fuera del Wi-Fi, `npx expo start --port 8081 --tunnel`. Escanea el QR con Cámara, abre Expo Go y entra en **Garaje**. Si iOS pide acceso a la red local, concédelo para que pueda llegar a Metro. Usa el QR actual si la PC cambia de IP. [Inicio con Expo](https://docs.expo.dev/get-started/start-developing/)

## QA con un solo Metro

Los recorridos usan `QA_BASE_URL` (por defecto `http://localhost:8081`). Si ese Metro no responde y necesitas uno temporal, usa el puerto 8770 y ciérralo al terminar. Tras cambiar dependencias, reinicia el Metro con `--clear`. No lo arranques con `CI=1`: en ese modo no recarga al guardar y el QA prueba un bundle viejo (pasó el 2026-12-09: verde con el código de antes).

```powershell
$env:QA_BASE_URL="http://localhost:8081"
node ../test-results/qa-ficha.cjs ../test-results/ficha-adulta-dark/despues dark
node ../test-results/qa-ficha.cjs ../test-results/ficha-adulta-light/despues light
node ../test-results/qa-alta-carro.cjs ../test-results/alta-light light
```

Para comprobar Consumo desde `movil/`, instala la aplicación con `npm ci` y abre Metro como se indica arriba. Con Chrome instalado, ejecuta:

```powershell
npm --prefix qa ci
npm --prefix qa run consumo
npm --prefix qa run consumo -- ../../test-results/consumo-dark dark
```

El recorrido usa un perfil temporal del navegador y dos carros ficticios importados desde una copia v6. Comprueba el regreso al mismo carro tras guardar desde Consumo y desde la Ficha, la conservación del motor original, las cargas del mismo día ingresadas fuera de orden y su corrección. Guarda capturas en `test-results/`. Puedes usar Edge instalado con `$env:QA_CHROMIUM_CHANNEL="msedge"`.

3. Ejecuta la etapa 1 del plan con datos ficticios primero. El diálogo de permisos de Expo Go pertenece a su cliente. Una compilación propia es necesaria para verificar el texto de permiso de Garage Spaceboard y para ensayar el segundo plano. [Expo Go](https://docs.expo.dev/get-started/start-developing/) · [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

En **Mi garaje**, elige marca, modelo, forma si falta, color, año, motor y km de hoy. El apodo se puede añadir al editar. Agrega otro carro cuando quieras. **+ Registrar** abre mantenimiento, reparación, combustible, kilometraje y recordatorio. El viaje manual y el GPS se abren desde **Rutas**. Cada entorno guarda su propio historial.

La prueba del paso 1 usa dos carros ficticios. Registra un servicio a 25,000 km con aceite y filtro. Crea el recordatorio cada 5,000 km desde 20,000 km, abre el servicio y vincúlalo al aviso. El próximo vencimiento debe quedar en 30,000 km. Recarga, abre el servicio y edita un trabajo. La línea de tiempo debe seguir mostrando una sola fila.

Verificado en Chrome con Expo web: ese recorrido completo, una carga de US$20 sin litros, conservar la edición al cancelar la salida y eliminar fotos del navegador al borrar un evento o un carro. En iPhone queda comprobar el selector de fotos, la eliminación de archivos y el movimiento y cierre de la cortina con Expo Go.

La app usa SQLite con el esquema versión 7 (detalle en [docs/specs/data-model.md](../docs/specs/data-model.md)). Las fotos quedan en el directorio de la app en el teléfono y en archivos locales del navegador en la vista web. Al eliminar el registro se limpian sus fotos. Los registros de muestra de Rutas son independientes de los carros. Al reiniciar, Garaje abre el primer carro disponible.

Las [especificaciones por generación](ESPECIFICACIONES.md) provienen de Wikipedia en inglés (CC BY-SA 4.0), con revisión exacta y selector manual cuando falta el dato. Incluyen motores, transmisiones y tracción globales, sin asegurar versiones vendidas en Panamá. El informe de cobertura y los comandos de regeneración y pruebas están en ese documento.

Para fotos en el teléfono se usan los paquetes oficiales expo-image-picker y expo-file-system. La ficha permite galería o cámara; sin permiso ofrece abrir Ajustes. Conviene comprobar selección, cancelación y eliminación en Expo Go antes de la prueba privada. Los campos usan los controles de React Native ya instalados. Expo UI queda pendiente de instalar.

## Pantalla del iPhone y extensiones de VS Code

Opciones comprobadas en documentación al 14 de noviembre de 2026.

| Opción | Qué permite |
|---|---|
| iPhone físico desde Windows | iPhone Mirroring permite usar el iPhone con el mouse de una Mac. AirPlay duplica la pantalla y Phone Screen de Microsoft está disponible para Android compatible. AirMirror Pro ofrece duplicación por AirPlay y control por Bluetooth LE con AssistiveTouch. Este equipo confirmó soporte BLE y del rol periférico. Queda comprobar el emparejamiento y el control con el iPhone físico. [Apple](https://support.apple.com/en-ca/120421) · [Microsoft](https://support.microsoft.com/en-US/Windows/Apps/PhoneLink/setting-up-and-using-phone-screen-in-the-phone-link) · [AirMirror Pro](https://airmirrorpro.com/specs) |
| VS Code | EmbeDroid documenta una pestaña interactiva de Android en Windows y requiere el SDK local y un AVD existente. Queda sin prueba local. Expo Tools ayuda con la configuración y la depuración. Radon IDE integra un emulador en el editor y su soporte oficial se limita a macOS. Expo Device Hub ofrece una vista interactiva en el navegador para Android en Windows y usa el SDK local. [EmbeDroid](https://marketplace.visualstudio.com/items?itemName=UtpalBarman.embedroid) · [Expo Tools](https://docs.expo.dev/develop/tools/#expo-tools-for-vs-code) · [Radon IDE](https://radon.swmansion.com/docs/getting-started/compatibility#supported-operating-systems) · [Expo Device Hub](https://expo.dev/blog/xcode-27-device-hub-expo-device-hub) |
| Simulador iOS remoto | Expo Simulators ofrece una vista interactiva en el navegador y puede abrir Expo Go desde un túnel de Metro. Expo documenta acceso en Starter, Production y Enterprise. `eas simulator:availability --json` consulta la disponibilidad sin consumir una sesión, con una cuenta autenticada y un proyecto vinculado. `expo whoami` devolvió `Not logged in` y este repo carece de ID de Expo Services. [Simuladores](https://docs.expo.dev/eas/simulators/introduction/) · [Expo Go remoto](https://docs.expo.dev/eas/simulators/works-with/expo-go/) · [Consulta de acceso](https://docs.expo.dev/eas/simulators/get-started/#check-account-availability) · [Planes](https://docs.expo.dev/eas/simulators/reference/usage-and-billing/) |

## Abrir sin estar en el mismo Wi-Fi (EAS Update)

La app está publicada en la cuenta de Expo de Angel (proyecto `@angeldelbiondo/garage-spaceboard`, rama `preview`). Para publicar los últimos cambios:

```powershell
npx eas-cli@latest update --branch preview --environment preview --message "qué cambió" --non-interactive
```

Se abre en Expo Go con el QR de la actualización en expo.dev, desde cualquier red y sin la PC prendida. La exportación queda en `dist/`, que git y TypeScript ignoran.

## Consultar el garaje desde tu asistente (MCP)

`npm --silent run mcp -- "ruta\a\Garage Spaceboard AAAA-MM-DD.zip"` abre una copia de la app como servidor MCP de solo lectura. Con eso, Claude Desktop o Claude Code responden con tus cifras: kilometraje, gasto, consumo, historial y la hoja para el mecánico. Especificación, herramientas y registro en el cliente: [MCP.md](MCP.md).

## Verificación

```powershell
npm run tipos
npm run lint
npm test
npx expo install --check
npx expo-doctor
npx expo export --platform ios --output-dir dist/ios
npx expo export --platform android --output-dir dist/android
```

Las pruebas cubren cálculo de combustible, validación de muestras GPS y el contrato de escritura y edición en SQLite. Las exportaciones son paquetes JS para cada plataforma.

**QA de carga rápida.** Con Metro activo, desde `movil/` ejecuta `npm ci --prefix qa` una vez y luego `node qa/carga-rapida.cjs light` y `node qa/carga-rapida.cjs dark`. Para el Metro de pruebas usa `$env:QA_BASE_URL = 'http://localhost:8770'`. Chrome usa un perfil temporal con recibos ficticios. Desde el acceso visible «Cargar combustible» del carro activo en Garaje, la prueba cuenta un toque para abrir y otro en «Confirmar y guardar nueva carga». Desde el menú flotante cuenta dos para abrir y el tercero para guardar. Desplazarse hasta un acceso y pulsar «Listo» quedan fuera de la cuenta. Si el monto o los litros cambian, se pueden escribir los valores reales antes de guardar.

Fuelio documenta que los litros registrados y los llenos se usan para calcular el consumo. En el atajo dejamos kilometraje y tanque sin anotar. Del recorrido de Duolingo adaptamos que la siguiente acción quede visible, aquí con los valores que la persona está confirmando. El recorrido QA comprueba también el primer recibo con solo monto, cancelar un borrador, editar, dos pulsaciones seguidas y mantener separados los carros. [Fuelio](https://www.fuel.io/en-US/faq/cost-per-mile-fuel-log/) · [Duolingo](https://blog.duolingo.com/new-duolingo-home-screen-design/)

**QA de Rutas.** Con Metro activo, desde `movil/` ejecuta `npm ci --prefix qa` una vez y luego `node qa/rutas.cjs light` y `node qa/rutas.cjs dark`. Si usas el Metro de prueba, asigna `$env:QA_BASE_URL = 'http://localhost:8770'`. El recorrido usa Chrome con un perfil temporal, restaura datos ficticios y prueba el ejemplo, la elección del carro, el eléctrico, el GPS simulado y el paso a manual tras denegar el permiso. También comprueba la fecha histórica, la edición y la reapertura tras restaurar. Guarda capturas y un ZIP de prueba en `test-results/rutas-*`.

**QA del resumen semanal.** Ejecuta `node qa/rutas-semanal.cjs light` y `node qa/rutas-semanal.cjs dark` con el mismo entorno. La fecha simulada cruza de año y está en lunes en UTC y domingo en Panamá. Se comprueban los denominadores por cifra, el filtro por carro confirmado, el legado, el ejemplo excluido, las semanas vacías y el recálculo después de editar un viaje. Las capturas y el ZIP ficticio quedan en `test-results/rutas-semanal-*`.

**Avisos en el teléfono (Android).** `expo-notifications` programa avisos locales; en Expo Go funcionan, y las push necesitan un dev build. Para probarlos en el emulador `Garage_Spaceboard_API_36`, haz lo siguiente:
1. Restaura una copia con recordatorios.
2. En Recordatorios toca «Activar avisos» y acepta el permiso.
3. Revisa las alarmas con `adb shell dumpsys alarm | Select-String expo.modules.notifications -Context 0,2`.
4. Para ver llegar un aviso, adelanta el reloj solo en el emulador: `adb root`, `adb shell settings put global auto_time 0` y `adb shell date MMDDhhmmYYYY.ss`. Vuelve a `auto_time 1` al terminar.

La alarma de Android es inexacta (ventana de una hora), así que el reloj se pone después de las 10:00. Lecciones de la primera prueba (2026-12-11):
- El primer arranque después de `--clear` dio «Cannot find native module 'ExpoSQLite'» y se resolvió al reabrir.
- Si el emulador se desconecta, se pierde `adb reverse tcp:8770 tcp:8770`: vuelve a ejecutarlo.
- En Expo Go 58, Android rechazó el canal propio con un NullPointerException nativo. Por eso la app usa el canal por defecto cuando no puede crear el suyo.

**Regresión completa.** Con Metro activo, `$env:QA_BASE_URL = 'http://localhost:8770'; npm run qa` corre los 10 recorridos en orden y para en el primero que falla (`npm run qa -- dark` usa el tema oscuro donde aplica). Se corre entera antes de cada commit que cambie la interfaz: dos veces un QA viejo se rompió por correr solo una parte.

**Regresión sin Metro (CI).** `npm run qa:estatico` exporta la web (`expo export --platform web`, salida en `dist/`), la sirve en `127.0.0.1:8790` con `qa/servidor-estatico.cjs` (mismas cabeceras que `metro.config.js`, y las rutas sin extensión caen en `index.html`) y corre los 10 recorridos contra ese servidor. `PORT` cambia el puerto. No necesita Metro y termina solo. El job `qa` del CI lo corre con el Chromium que instala Playwright (`QA_CHROMIUM_CHANNEL=chromium`); si falla, sube `test-results/` como artefacto.

### Guardarraíles de código

`tipos`, `lint` y `test` se repiten solos en tres lugares: el CI (`.github/workflows/ci.yml`, dos jobs en cada push a `main` y cada pull request, sin costo: `verificar` con tipos, lint y pruebas, y `qa` con la regresión visual), el pre-commit y tu terminal.

- **Lint.** `eslint.config.js` parte de la configuración oficial de Expo (`eslint-config-expo`, SDK 58) y agrega los límites entre capas. Cada regla dice qué hacer. `src/datos` y los módulos puros (`src/rutas/datos.ts`, `src/rutas/medicion.ts`) no importan pantallas, componentes ni React, porque las pruebas los corren con `node --test` sin Metro. Las pantallas (`src/app`) no se importan desde otros módulos. `pruebas/limites-lint.test.mts` comprueba que esas reglas siguen mordiendo.
- **Avisos.** Tres reglas del React Compiler (`react-hooks/refs`, `react-hooks/set-state-in-effect`, `react-hooks/immutability`) están en aviso porque la app no activa el compilador y marcaban 33 usos existentes. `npm run lint` muestra solo errores y aplica el tope de avisos (`--max-warnings`), que solo baja: si falla por el tope, corrige los avisos nuevos, no subas el número. La lista completa de avisos sale con `npx eslint .` (o `npx eslint <archivo>`). Cuando se limpien, esas reglas pasan a `error`.
- **Pre-commit.** Se activa una vez por clon con `git config core.hooksPath .githooks`. Corre `tipos` y `lint` solo si el commit toca `movil/` (unos 25 s). Para saltarlo en un caso puntual: `git commit --no-verify`; el CI lo vuelve a correr.
- **Límite conocido.** `no-restricted-imports` solo ve `import` y `export ... from`: no ve un `require()` (como los de `especificaciones-carga.ts`) ni un `import()` dinámico. Medido el 19 de noviembre de 2026 con archivos de prueba.

| Comprobación del 14 de noviembre de 2026 | Resultado |
|---|---|
| Android nativo | Pixel 8 virtual, API 36, aceleración WHPX y Expo Go 58.0.5. Pasaron el ejemplo, la validación de nombre, el guardado, la reapertura después de cerrar Expo Go y la edición a 13 km con una sola fila. El enlace por `10.0.2.2` recuperó el preview cuando el reenvío de ADB dejó de estar disponible. |
| Web | Edge a 390 × 844. Pasaron el estado vacío, el ejemplo, la validación de nombre, el guardado, la recarga, la reapertura y la edición con una sola fila. |
| iPhone | Metro LAN entregó el manifiesto `exposdk:58.0.0` y el bundle iOS respondió HTTP 200 desde la PC. Pendiente escanear el QR en el iPhone, verificar permisos y medir un trayecto conocido de la etapa 1. |

Dependencias de este corte: Expo Router para la navegación, SQLite para los resúmenes, Location para GPS explícito, Zod para validar registros, Expo Crypto para identificadores, Expo Font/Image y Lucide para la UI existente. React Native Web y Metro Runtime permiten revisar en Windows. La ilustración y Nunito se copiaron a los recursos de la app para que Metro pueda empacarlos. Se conserva el aviso OFL de la fuente.

Agregadas el 15 de noviembre: Expo Haptics para el toque ligero al abrir Registrar y Expo Image Picker para elegir fotos; ambas vienen en Expo Go. El menú de Registrar usa la API `Animated` de React Native, sin dependencias de animación.

**Catálogo de marcas y modelos.** Datos de vehículos por [VehiclesDB](https://vehiclesdb.com) (CC BY 4.0, versión 2026.11.10) y [Wikidata](https://www.wikidata.org/) (CC0). Combinamos, normalizamos nombres y alias, eliminamos duplicados y filtramos autos. El paquete contiene 906 marcas y 12,243 modelos en 392,323 bytes. Los crudos no entran en el paquete; la app funciona sin conexión y permite escribir lo que no encuentre. Crédito y avisos originales en **Acerca de los datos**, enlazado desde el alta; se conserva también [la atribución original](src/datos/VEHICLESDB-ATTRIBUTION.md).

Para regenerar, desde `movil/`, con Node 24: `node scripts/vehiculos/combinar.mts`. Descarga la URL compacta solicitada y fija esa misma versión para consultar modelos, marcas y atribución. El orden usa `mass_decile` ascendente (1 es mayor presencia); después modelos sin decil y, al final, los aportados solo por Wikidata en orden alfabético. No es popularidad en Panamá. `scripts/vehiculos/fuentes.json` conserva versión y SHA-256; los crudos quedan en `../test-results/catalogo/`.

La instantánea CC0 anterior está en `scripts/vehiculos/wikidata.json`, fuera de las importaciones de la app. Para actualizarla con Python 3: `python -I scripts/vehiculos/descargar.py <carpeta>/crudo.json`, luego `python -I scripts/vehiculos/procesar.py <carpeta> scripts/vehiculos/wikidata.json`, y por último el combinador. El servicio de Wikidata limita las consultas; el descargador guarda partes y espera entre ellas. Los alias pueden describir modelos emparentados: la unión da prioridad al nombre exacto y no colapsa dos nombres distintos de VehiclesDB. El filtrado conserva `kind=car` y excluye coincidencias comerciales del crudo de Wikidata; ambas fuentes pueden tener errores de clasificación. La forma siempre se puede corregir en Editar carro.

La auditoría npm del 14 de noviembre reportó un aviso moderado de `minimatch` en `@expo/fingerprint`, propagado a tres paquetes del árbol. La corrección publicada exige un cambio de versión mayor fuera del rango declarado por Fingerprint. Se conserva el SDK compatible y queda pendiente reevaluar el parche del proveedor antes de distribuir. [Aviso](https://github.com/advisories/GHSA-g3hv-75wg-m249)
