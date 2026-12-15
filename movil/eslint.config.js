// Guardarraíles de movil/ (2026-11-19). Detalle y límites en README.md, sección "Guardarraíles de código".
// Capas: src/datos y los módulos puros de src/rutas (datos.ts, medicion.ts) son lógica que las pruebas corren con
// node --test, sin Metro. src/*.tsx y src/rutas/{resumen.tsx,seguimiento.ts} son UI. src/app son pantallas (expo-router).
// Se usa no-restricted-imports del núcleo y no import/no-restricted-paths: en Windows su `target` con globs no hace match.
// Límite conocido: no-restricted-imports solo ve import y export ... from; no ve require() ni import() dinámico.
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
// Expo aplica parser y reglas de TypeScript solo a .ts y .tsx. El servidor MCP y su prueba son .mts: se reutiliza ese mismo bloque.
const bloqueTypescript = require("eslint-config-expo/flat/utils/typescript.js").find((bloque) => bloque.files?.includes("**/*.ts"));

const pantallas = ["**/app", "**/app/**"];
const mensajePantallas =
  "Las pantallas (src/app) las carga expo-router: no se importan desde otros módulos. Saca lo compartido a un componente en src/ y úsalo desde la pantalla.";
const mensajePuro =
  "Este módulo es lógica pura que las pruebas corren con node --test, sin Metro: no importes React, React Native, pantallas ni UI. Pon el hook o el componente en src/ y llama a esta lógica desde allí.";

// Módulo puro. Un solo segmento ("../x") es un módulo de la raíz de src/: el glob "../*" también alcanzaría "../rutas/datos".
// La UI de src/rutas se nombra exacta y según desde dónde se importa, para no frenar un futuro src/datos/resumen.ts.
const puro = (uiDeRutas) => ({
  "no-restricted-imports": [
    "error",
    {
      paths: ["react", "react-native", "expo-router"].map((name) => ({ name, message: mensajePuro })),
      patterns: [
        { regex: "^\\.\\./[^/]+$", message: mensajePuro },
        { group: pantallas, message: mensajePuro },
        { regex: uiDeRutas, message: mensajePuro },
      ],
    },
  ],
});

module.exports = defineConfig([
  expoConfig,
  { ignores: ["dist/*", ".expo/*"] },
  {
    rules: {
      // Subir a error cuando se limpien o si se activa React Compiler.
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/app/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: pantallas, message: mensajePantallas }] }],
    },
  },
  { ...bloqueTypescript, files: ["mcp/**/*.mts", "pruebas/mcp.test.mts"] },
  { files: ["src/datos/**/*.ts"], rules: puro("^\\.\\./rutas/(resumen|seguimiento)(\\.tsx?)?$") },
  { files: ["src/rutas/datos.ts", "src/rutas/medicion.ts"], rules: puro("^\\./(resumen|seguimiento)(\\.tsx?)?$") },
]);
