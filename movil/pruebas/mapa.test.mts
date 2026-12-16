import assert from "node:assert/strict";
import test from "node:test";
import { hasta, kmDe, resumen, semanaEjemplo, type Punto } from "../src/datos/mapa.ts";

const recta: Punto[] = [[9, -79.5], [9, -79.49]];

test("hasta corta el recorrido por distancia: nada, la mitad y todo", () => {
  assert.equal(hasta(recta, 0).length, 2);
  assert.ok(Math.abs(kmDe(hasta(recta, 0.5)) - kmDe(recta) / 2) < 0.001);
  assert.deepEqual(hasta(recta, 1), recta);
  assert.deepEqual(hasta(recta, 5), recta);
});

test("resumen: cuenta viajes, km y la ruta más repetida", () => {
  const r = resumen(semanaEjemplo);
  assert.equal(r.viajes, 6);
  assert.equal(r.repetida, "Casa → Costa del Este");
  assert.equal(r.veces, 3);
  assert.ok(r.km > 30 && r.km < 80, String(r.km));
  assert.equal(r.minutos, 148);
  assert.ok(Math.abs(r.costo - r.km * 0.0748) < 0.001);
});
