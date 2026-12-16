# Garage Spaceboard · Arquitectura

**Estado:** 14 de diciembre de 2026.
**Alcance:** arquitectura original (el diagrama del 3 de diciembre) y arquitectura actual del repo. Las rutas son relativas a `movil/` salvo que se indique otra.

**Fuentes:**

- [Diagrama original (SVG)](../../entregables/universidad/arquitectura-garage-spaceboard.svg) y [entrega, sección 2](../../entregables/universidad/entrega-proyecto-final.md).
- [`movil/package.json`](../../movil/package.json), [`movil/eslint.config.js`](../../movil/eslint.config.js), [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`.githooks/pre-commit`](../../.githooks/pre-commit).
- [README de `movil/`](../../movil/README.md), [MCP](../../movil/MCP.md), [plan de inicio](../../PLAN-INICIO.md), [diseño](../../DISENO.md).

## 1. Arquitectura original

El diagrama original describe una app local-first. Los datos viven en SQLite del teléfono. La ubicación se usa solo en primer plano. La copia la controla la persona. La función en la nube y DeepSeek aparecen como propuesta futura, sin conectar.

```mermaid
flowchart LR
  persona(["Persona dueña"])
  subgraph original ["App móvil · iOS y Android · Expo · React Native"]
    nav["Interfaz: Garaje · Registrar · Rutas · Recordatorios"]
    reglas["Funciones y reglas: bitácora por carro, costos, fotos, recordatorios por fecha o km, consumo estimado con cargas reales"]
    sqlite[("SQLite: carros, eventos, viajes, recordatorios")]
    archivos["Archivos y referencias: fotos locales, catálogo de vehículos, fuente por versión"]
    ubic["Expo Location: ubicación en primer plano, sin seguimiento en segundo plano"]
    copia["Copia ZIP: expo-file-system, fflate, expo-sharing, expo-document-picker"]
  end
  nube["Función en la nube (propuesta, no conectada)"]
  deepseek["Proveedor de IA DeepSeek (propuesta, no conectado)"]
  persona --> nav
  nav --> reglas
  reglas --> sqlite
  reglas --> archivos
  reglas --> ubic
  sqlite --> copia
  copia --> persona
  reglas -.-> nube
  nube -.-> deepseek
```

## 2. Arquitectura final (14 de diciembre de 2026)

Diagrama de los componentes que existen hoy en `movil/` y el servidor MCP. Las líneas punteadas son lo que todavía no está conectado.

```mermaid
flowchart TB
  persona(["Persona dueña"])

  subgraph ui ["Pantallas · src/app · expo-router"]
    tabs["Pestañas: Garaje · Rutas · Recordatorios · IA"]
    reg["Registrar · botón flotante · src/registrar.tsx"]
    stack["Pantallas: carro · ficha · evento · viaje · panel · aviso · encuadre · tus-datos · acerca-datos"]
  end

  subgraph compartida ["UI compartida · src"]
    visual["visual.tsx · tokens, Pantalla, Boton, Universo"]
    garajeui["garaje-ui.tsx · Fila, Campo, Editor, SelectorCarro"]
    ctx["garaje-contexto.tsx · carro activo"]
    seguim["rutas/seguimiento.ts y rutas/resumen.tsx · medición en vivo"]
  end

  subgraph dominio ["Dominio puro · src/datos y src/rutas"]
    datos["bitacora, panel, consumo, garaje, copia, copia-zip, notificaciones, hoja-de-vida"]
    rutasd["rutas/datos, medicion, combustible, semanal"]
  end

  subgraph persistencia ["Persistencia en el teléfono"]
    sqlite[("SQLite · expo-sqlite · 7 migraciones")]
    kv["kv-store · avisos ya programados"]
    fotos["Fotos · expo-file-system"]
    catalogos["Catálogos estáticos · vehiculos.json, especificaciones, consumo-referencias.json, fotos-modelos.ts"]
  end

  subgraph servicios ["Servicios del teléfono"]
    ubic["Ubicación · expo-location · primer plano"]
    avisos["Avisos locales · expo-notifications"]
    copiaarch["Copia · copias-archivos.ts · expo-sharing · expo-document-picker"]
  end

  subgraph mcp ["Servidor MCP · solo lectura · devDependency"]
    servidor["mcp/garaje-mcp.mts · 6 herramientas"]
    memoria[("SQLite en memoria · node:sqlite")]
  end

  asistente["Asistente MCP · Claude Desktop o Claude Code"]
  nube["Función en la nube · no conectada"]
  deepseek["DeepSeek · no conectado"]

  persona --> tabs
  persona --> reg
  tabs --> stack
  reg --> stack
  stack --> garajeui
  stack --> visual
  stack --> ctx
  stack --> seguim
  garajeui --> datos
  seguim --> rutasd
  datos --> sqlite
  rutasd --> sqlite
  datos --> fotos
  datos --> catalogos
  seguim --> ubic
  avisos --> datos
  copiaarch --> datos
  copiaarch --> sqlite
  servidor --> memoria
  servidor --> datos
  asistente -->|"stdio, copia ZIP"| servidor
  stack -.-> nube
  nube -.-> deepseek
```

### 2.1 Capas y restricciones

| Capa | Ruta en `movil/` | Responsabilidad | Restricción verificable |
|---|---|---|---|
| Pantallas | `src/app/` (expo-router) | Navegación de 4 pestañas y 9 pantallas de pila. | Fuera de `src/app`, ningún módulo importa pantallas (`eslint.config.js`). |
| UI compartida | `src/visual.tsx`, `src/garaje-ui.tsx`, `src/ficha-ui.tsx`, `src/avisos-ui.tsx`, `src/garaje-contexto.tsx` | Look adulto, controles, estado del carro activo. | Puede usar React y React Native. |
| Dominio puro | `src/datos/*.ts`, `src/rutas/datos.ts`, `src/rutas/medicion.ts` | Cálculos, validación con Zod, copia ZIP, planeación de avisos. | No importa React, React Native, expo-router ni pantallas (`eslint.config.js`). Usa `import type` de expo-sqlite. Se prueba con `node --test`. |
| Lógica de rutas | `src/rutas/combustible.ts`, `src/rutas/semanal.ts` | Combustible estimado y resumen semanal. | Sin React. No tiene regla de pureza propia. |
| UI de rutas | `src/rutas/seguimiento.ts`, `src/rutas/resumen.tsx` | Medición en vivo con hooks de React. | Queda fuera del dominio puro por diseño. |
| Persistencia | `src/datos/garaje.ts` (esquema y migraciones), `src/datos/bitacora.ts`, `src/rutas/datos.ts` | SQLite local. | 7 migraciones con `PRAGMA user_version`. |
| Fotos | `src/fotos.ts`, `src/fotos.web.ts` | Adjuntar, guardar y borrar fotos en el teléfono. | expo-image-picker y expo-file-system. |
| Ubicación | `src/rutas/ubicacion.ts`, `src/rutas/seguimiento.ts` | Viaje en primer plano. | `Location.watchPositionAsync` con precisión alta cada 3 s. No hay TaskManager. |
| Avisos | `src/avisos-telefono.ts`, `src/datos/notificaciones.ts` | Avisos locales a las 9:00. | `anticipoKm = 500`; `hora = 9` por defecto. |
| Copia | `src/datos/copia.ts`, `src/datos/copia-zip.ts`, `src/copias-archivos.ts` | Exportar e importar el garaje en ZIP. | fflate en el dominio; expo-file-system y expo-sharing en `copias-archivos.ts`. |
| Catálogos | `src/datos/vehiculos.json`, `src/datos/especificaciones/`, `src/datos/consumo-referencias.json`, `src/datos/fotos-modelos.ts`, `src/datos/pinturas-modelos.ts` | Datos de referencia con fuente y licencia. | Atribución en `ESPECIFICACIONES.md`, `CONSUMO.md` y la pantalla Acerca de los datos. |
| MCP | `mcp/garaje-mcp.mts` | Consulta de solo lectura sobre una copia. | SQLite en memoria con `PRAGMA query_only` ([MCP.md](../../movil/MCP.md)). Reutiliza `src/datos` sin Expo. |

## 3. Qué cambió y por qué

| Tema | Original (diagrama del 3 de diciembre) | Final (14 de diciembre) | Por qué | Fuente |
|---|---|---|---|---|
| Navegación | Cuatro destinos: Garaje, Registrar, Rutas, Recordatorios. | Cuatro pestañas: Garaje, Rutas, Recordatorios, IA. Registrar es un botón flotante sobre la barra y abre Combustible, Kilometraje, Mantenimiento, Reparación y Recordatorio. | Registrar es una acción, no un destino. El viaje manual vive en Rutas. | `src/app/(pestanas)/_layout.tsx`, `src/registrar.tsx`, [DISENO.md](../../DISENO.md) |
| Asistente de IA | Propuesta futura: función en la nube y DeepSeek. | Sigue sin conectar. La pestaña IA muestra la hoja de vida para el mecánico y el acceso a recordatorios, sin respuestas simuladas. | La llave no puede ir en la app. La suscripción (fase 5) y la función en la nube van antes de la IA por voz (fase 6). | [PLAN-INICIO.md](../../PLAN-INICIO.md), fases 5 y 6; `src/app/(pestanas)/ia.tsx` |
| Ubicación | Solo primer plano, sin segundo plano. | Igual. No hay TaskManager ni permiso de segundo plano. | Los viajes automáticos son la fase 1 del plan y están pospuestos (requieren cuenta de Apple Developer, US$99). | `src/rutas/ubicacion.ts`; [PLAN-INICIO.md](../../PLAN-INICIO.md) |
| Avisos locales | No aparecían. | `expo-notifications` programa avisos locales. Se dispara un aviso cuando un recordatorio llega a su fecha o le faltan 500 km o menos. | El plan los ubica en la fase 4, pero el código ya los trae. Verificados en emulador Android; sin medir uso. | `src/avisos-telefono.ts`, `src/datos/notificaciones.ts`, [DISENO.md](../../DISENO.md) |
| Servidor MCP | No existía. | `mcp/garaje-mcp.mts` con 6 herramientas de solo lectura sobre una copia ZIP. Sin red y sin cuenta. Solo en devDependencies. | Consultar el garaje desde un asistente sin construir IA propia ni servidor. | [MCP.md](../../movil/MCP.md); [README raíz](../../README.md), «Herramientas de trabajo» |
| Esquema de datos | SQLite, versión 2 según el plan. | 7 migraciones con `PRAGMA user_version`. | Cada cambio de esquema se agrega como migración y no reescribe la anterior. | `src/datos/garaje.ts` (lista `migraciones`) |
| Catálogos y fotos | Catálogo de vehículos y fotos locales. | Catálogo de 906 marcas y 12,243 modelos (VehiclesDB y Wikidata). 25 archivos de especificaciones por marca. 61 fotos con licencia. 58 referencias de consumo de Canadá, México y Australia. | Cada dato se muestra con su fuente, licencia y versión. | [README de `movil/`](../../movil/README.md); [CONSUMO.md](../../movil/CONSUMO.md); [ESPECIFICACIONES.md](../../movil/ESPECIFICACIONES.md) |
| Copia | ZIP con expo-file-system y fflate. | Igual, con límites: 2 GB en total, 9,999 fotos, 25 MB por foto y 32 MB de datos. La restauración acepta el parámetro `deshacer`. | Evita archivos grandes o ajenos sin dañar los datos actuales. | `src/datos/copia-zip.ts` (`ErrorCopia`); `src/datos/copia.ts` (`restaurarCopia`) |
| Vista web | No estaba. | React Native Web con SQLite WASM. Variantes `*.web.ts` para avisos, copias, fotos y ubicación. | Probar en Windows sin iPhone. | [README de `movil/`](../../movil/README.md) |
| Calidad | No se describía. | CI en GitHub Actions, pre-commit local y QA visual con Playwright. | Ver la sección 5. | `.github/workflows/ci.yml`, `.githooks/pre-commit`, `qa/todo.cjs` |
| Límites de capa | No se describían. | Reglas de lint en `eslint.config.js` y una prueba que comprueba que siguen activas. | Las pruebas de dominio corren sin Metro ni dispositivo. | `eslint.config.js`; `pruebas/limites-lint.test.mts` |

## 4. Stack con versiones

Versiones tomadas de `movil/package.json`. El lockfile fija las exactas.

| Capa | Paquete | Versión | Uso |
|---|---|---|---|
| App | expo | ~58.0.25 | SDK, Expo Go y compilaciones |
| App | react-native | 0.88.1 | UI nativa |
| App | react | 19.3.0 | UI |
| App | expo-router | ~58.0.31 | Navegación por archivos en `src/app` |
| App | react-native-reanimated | 4.7.1 | Animaciones |
| App | react-native-worklets | 0.13.0 | Requerido por Reanimated |
| App | react-native-gesture-handler | ~3.3.0 | Gestos |
| App | react-native-safe-area-context | ~5.11.1 | Áreas seguras |
| App | react-native-screens | ~4.30.1 | Pantallas nativas |
| App | react-native-svg | 15.16.0 | Siluetas e íconos SVG |
| App | expo-blur, expo-glass-effect, expo-symbols | ~58.0.6, ~58.0.5, ~58.0.5 | Barra con vidrio y símbolos |
| App | expo-haptics | ~58.0.8 | Toque ligero al abrir Registrar |
| App | lucide-react-native | ^1.73.0 | Íconos |
| Datos | expo-sqlite | ~58.0.17 | SQLite local y kv-store de avisos |
| Datos | zod | ^4.6.7 | Validación de registros y copia |
| Datos | fflate | ^0.8.3 | ZIP de la copia |
| Archivos | expo-file-system | ~58.0.13 | Fotos y copia |
| Archivos | expo-sharing | ~58.0.23 | Compartir la copia |
| Archivos | expo-document-picker | ~58.0.5 | Elegir la copia para restaurar |
| Archivos | expo-image-picker | ~58.0.10 | Elegir o tomar fotos |
| Archivos | expo-image | ~58.0.18 | Mostrar fotos e ilustraciones |
| Archivos | expo-crypto | ~58.0.8 | Identificadores |
| Teléfono | expo-location | ~58.0.22 | Ubicación en primer plano |
| Teléfono | expo-notifications | ~58.1.11 | Avisos locales |
| Teléfono | expo-updates | ~58.0.22 | Actualizaciones con EAS Update ([README](../../movil/README.md)) |
| Web | react-native-web, react-dom, @expo/metro-runtime | ^0.21.4, 19.3.0, ~58.0.17 | Vista web de desarrollo |
| Dev | typescript | ~6.0.3 | Tipos |
| Dev | eslint, eslint-config-expo | ^9.39.5, ~58.0.4 | Lint y reglas de capa |
| Dev | @modelcontextprotocol/server, @modelcontextprotocol/client | ^2.5.0 | Servidor MCP; el cliente solo lo usa `pruebas/mcp.test.mts` |
| QA | playwright (en `qa/package.json`) | 1.65.1 | Recorridos de regresión visual |
| Runtime | Node | 24 en CI; 24.11.1 probado en el README | El servidor MCP requiere Node 22.18 o más nuevo |

## 5. Estrategia de calidad

| Control | Qué corre | Dónde corre | Estado al 14 de diciembre de 2026 |
|---|---|---|---|
| Tipos | `npm run tipos` (`tsc --noEmit`) | CI, pre-commit y local | Pasa. Código de salida 0. |
| Lint | `npm run lint` (`eslint . --quiet --max-warnings 41`) | CI, pre-commit y local | Pasa. 0 errores y 41 avisos, igual al tope. El tope solo puede bajar. |
| Pruebas unitarias | `npm test` (`node --test pruebas/*.test.mts`) | CI y local | 158 de 158 pasan (16 dic 2026). |
| Límites de capa | Reglas `no-restricted-imports` en `eslint.config.js` y `pruebas/limites-lint.test.mts` | Lint y pruebas | Activos. |
| QA visual | `npm run qa`: 10 recorridos Playwright contra Metro (`QA_BASE_URL`) | Solo local | No se ejecutó en esta sesión. No está en CI. |
| Dispositivo | Expo Go en iPhone, emulador Android y navegador | Manual | iPhone pendiente. Android y web verificados (README). |
| Compilación nativa | `npx expo export --platform ios` y `android` | Manual (README) | No está en CI. |

**CI** ([`ci.yml`](../../.github/workflows/ci.yml)): un solo job en `ubuntu-latest` con Node 24. Corre en cada push a `main` y en cada pull request. Ejecuta `npm ci`, `npm run tipos`, `npm run lint` y `npm test`. No ejecuta el QA visual ni la compilación nativa. No se consultó el historial de GitHub Actions para este documento; el estado de CI es el del archivo, no de una ejecución revisada.

**Pre-commit** ([`.githooks/pre-commit`](../../.githooks/pre-commit)): corre `tipos` y `lint` solo si el commit toca `movil/`. No corre las pruebas; eso lo hace el CI. Está activo en este clon (`core.hooksPath` = `.githooks`).

**Riesgo principal:** el QA visual, que cubre la regresión de la interfaz, depende de Metro y Chrome en la máquina del desarrollador. Si un cambio de interfaz no pasa el QA completo, el CI no lo detecta.

## 6. Dudas abiertas

1. **Registrar en el diseño.** `DISENO.md`, sección del 13 de noviembre, lista «Viaje» dentro de Registrar. El código tiene «Mantenimiento» y el viaje vive en Rutas. Conviene corregir el diseño o el código.
2. **Fase de la IA.** La entrega dice que la asistencia de IA queda para una etapa posterior y que la suscripción queda fuera de esta entrega ([entrega-proyecto-final.md:53](../../entregables/universidad/entrega-proyecto-final.md)). El plan ([PLAN-INICIO.md](../../PLAN-INICIO.md)) separa la suscripción (fase 5) y la IA por voz (fase 6). Este documento sigue al plan.
3. **Avisos locales.** El plan los ubica en la fase 4, pero ya están implementados. Ver la duda 3 de `outcome.md`.
4. **QA fuera de CI.** Decidir si el QA visual se agrega al CI (requiere Metro y un navegador en el runner) o si se mantiene como control local obligatorio antes de cada commit de interfaz.
5. **Documentos desactualizados.** `movil/README.md` menciona «tablas SQLite v5» y `PLAN-INICIO.md` menciona «versión 2». El esquema actual tiene 7 migraciones.
