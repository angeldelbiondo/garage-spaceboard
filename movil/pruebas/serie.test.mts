import assert from "node:assert/strict";
import test from "node:test";
import { enSerie } from "../src/datos/serie.ts";

const pausa = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

test("dos sincronizaciones no se solapan: la segunda espera a que termine la primera", async () => {
  const bitacora: string[] = [];
  const tarea = enSerie(async (nombre: string, ms: number) => {
    bitacora.push(`inicio ${nombre}`);
    await pausa(ms);
    bitacora.push(`fin ${nombre}`);
  });
  await Promise.all([tarea("uno", 20), tarea("dos", 1)]);
  assert.deepEqual(bitacora, ["inicio uno", "fin uno", "inicio dos", "fin dos"]);
});

test("un fallo no detiene la cola: la llamada siguiente corre igual", async () => {
  const bitacora: string[] = [];
  const tarea = enSerie(async (fallar: boolean) => {
    bitacora.push(fallar ? "falla" : "corre");
    if (fallar) throw new Error("falla");
  });
  const primera = tarea(true);
  const segunda = tarea(false);
  await assert.rejects(primera, /falla/);
  await segunda;
  assert.deepEqual(bitacora, ["falla", "corre"]);
});
