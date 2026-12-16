import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { ESLint } from "eslint";

const raiz = fileURLToPath(new URL("../", import.meta.url));
const eslint = new ESLint({ cwd: raiz });
const leer = (ruta: string) => readFileSync(resolve(raiz, ruta), "utf8");

// Archivos que la auditoría 2026-12-15 tocó: sin refs durante el render (H27), sin BOM (H32) ni imports sin uso (H26).
const tocados = ["src/garaje-graficos.tsx", "src/carro-ilustrado.tsx", "src/registrar.tsx", "src/app/(pestanas)/index.tsx"];

test("H27/H26/H32: los archivos tocados quedan sin avisos de lint", async () => {
  const avisos: string[] = [];
  for (const ruta of tocados) {
    const [resultado] = await eslint.lintText(leer(ruta), { filePath: resolve(raiz, ruta) });
    for (const aviso of resultado.messages) avisos.push(`${ruta}:${aviso.line}:${aviso.column} ${aviso.ruleId}`);
  }
  assert.deepEqual(avisos, []);
});

test("H26: garaje-graficos ya no conserva AccionIlustrada, que no tenía usos", () => {
  assert.doesNotMatch(leer("src/garaje-graficos.tsx"), /AccionIlustrada/);
});

test("H30: Dato no recibe la prop universo que nunca usa", () => {
  assert.doesNotMatch(leer("src/app/(pestanas)/index.tsx"), /\buniverso\b/);
});
