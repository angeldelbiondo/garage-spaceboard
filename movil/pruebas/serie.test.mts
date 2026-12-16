import assert from "node:assert/strict";
import test from "node:test";
import { enSerie } from "../src/datos/serie.ts";

const pausa = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

test("dos sincronizaciones no se solapan: la segunda espera a que termine la primera", async () => {
  const bitacora: string[] = [];
  const tarea = enSerie(async (_vigente, nombre: string, ms: number) => {
    bitacora.push(`inicio ${nombre}`);
    await pausa(ms);
    bitacora.push(`fin ${nombre}`);
  });
  await Promise.all([tarea("uno", 20), tarea("dos", 1)]);
  assert.deepEqual(bitacora, ["inicio uno", "fin uno", "inicio dos", "fin dos"]);
});

test("un fallo no detiene la cola: la llamada siguiente corre igual", async () => {
  const bitacora: string[] = [];
  const tarea = enSerie(async (_vigente, fallar: boolean) => {
    bitacora.push(fallar ? "falla" : "corre");
    if (fallar) throw new Error("falla");
  });
  const primera = tarea(true);
  const segunda = tarea(false);
  await assert.rejects(primera, /falla/);
  await segunda;
  assert.deepEqual(bitacora, ["falla", "corre"]);
});

test("una tarea que nunca resuelve vence a su tiempo máximo y la siguiente corre", { timeout: 2000 }, async () => {
  const bitacora: string[] = [];
  const tarea = enSerie(async (_vigente, nombre: string, colgar: boolean) => {
    bitacora.push(`inicio ${nombre}`);
    if (colgar) await new Promise<void>(() => {});
    bitacora.push(`fin ${nombre}`);
  }, 20);
  const colgada = tarea("colgada", true);
  const siguiente = tarea("siguiente", false);
  await assert.rejects(colgada, /tardó más de 20 ms/);
  await siguiente;
  assert.deepEqual(bitacora, ["inicio colgada", "inicio siguiente", "fin siguiente"]);
});

test("R4 vigencia: una tarea vencida ve su señal en falso cuando empieza la siguiente; la última sigue vigente", { timeout: 2000 }, async () => {
  const vigencias: Array<() => boolean> = [];
  const tarea = enSerie(async (vigente: () => boolean, colgar: boolean) => {
    vigencias.push(vigente);
    if (colgar) await new Promise<void>(() => {});
  }, 20);
  const vencida = tarea(true);
  const siguiente = tarea(false);
  await assert.rejects(vencida, /tardó más de 20 ms/);
  await siguiente;
  assert.deepEqual(vigencias.map((vigente) => vigente()), [false, true]);
});
