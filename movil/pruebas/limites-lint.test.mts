import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const eslint = new ESLint({ cwd: fileURLToPath(new URL("../", import.meta.url)) });
const regla = "no-restricted-imports";
const mensajePuro = "Este módulo es lógica pura";
const mensajePantallas = "Las pantallas (src/app) las carga expo-router";

async function infracciones(filePath: string, ruta: string) {
  const [resultado] = await eslint.lintText(`import "${ruta}";`, { filePath });
  assert.equal(resultado.fatalErrorCount, 0);
  return resultado.messages.filter((mensaje) => mensaje.ruleId === regla);
}

const prohibidos = [
  ["src/datos/x.ts", "../visual", mensajePuro],
  ["src/datos/x.ts", "../tema", mensajePuro],
  ["src/datos/x.ts", "../app/carro", mensajePuro],
  ["src/datos/x.ts", "../rutas/seguimiento", mensajePuro],
  ["src/datos/x.ts", "../rutas/resumen", mensajePuro],
  ["src/datos/x.ts", "react-native", mensajePuro],
  ["src/rutas/medicion.ts", "../visual", mensajePuro],
  ["src/rutas/medicion.ts", "./resumen", mensajePuro],
  ["src/rutas/datos.ts", "./seguimiento.ts", mensajePuro],
  ["src/visual.tsx", "./app/carro", mensajePantallas],
  ["src/rutas/resumen.tsx", "../app/viaje", mensajePantallas],
] as const;

for (const [archivo, ruta, mensaje] of prohibidos) {
  test(`${archivo} rechaza ${ruta} como error de capas`, async () => {
    const avisos = await infracciones(archivo, ruta);
    assert.ok(
      avisos.some((aviso) => aviso.severity === 2 && aviso.message.includes(mensaje)),
      `Se esperaba un error de ${regla} con el mensaje «${mensaje}»`,
    );
  });
}

const permitidos = [
  ["src/datos/x.ts", "./bitacora.ts"],
  ["src/datos/x.ts", "../rutas/datos"],
  ["src/datos/x.ts", "zod"],
  ["src/datos/x.ts", "expo-sqlite"],
  ["src/datos/x.ts", "./resumen"],
  ["src/rutas/medicion.ts", "../datos/resumen"],
  ["src/rutas/resumen.tsx", "../visual"],
  ["src/app/carro.tsx", "../visual"],
  ["src/app/carro.tsx", "../datos/bitacora"],
] as const;

for (const [archivo, ruta] of permitidos) {
  test(`${archivo} permite ${ruta}`, async () => {
    assert.deepEqual(await infracciones(archivo, ruta), []);
  });
}

test("ESLint conserva las severidades de las reglas de React", async () => {
  const config = await eslint.calculateConfigForFile("src/visual.tsx");
  const severidades = {
    "react-hooks/exhaustive-deps": 1,
    "react-hooks/rules-of-hooks": 2,
    "react-hooks/refs": 1,
    "react-hooks/set-state-in-effect": 1,
    "react-hooks/immutability": 1,
  };

  for (const [reglaReact, severidad] of Object.entries(severidades)) {
    assert.equal(config?.rules?.[reglaReact]?.[0], severidad, reglaReact);
  }
});
