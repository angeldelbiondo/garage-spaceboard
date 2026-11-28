import assert from "node:assert/strict";
import test from "node:test";
import { encuadreInicial, geometriaFoto, leerEncuadre, limitarEncuadre } from "../src/datos/encuadre.ts";
import { guardarCarro, guardarFotoCarro, leerCarro, leerEventos, type Carro } from "../src/datos/bitacora.ts";
import { iniciarDatos } from "../src/datos/garaje.ts";
import { abrirMemoria } from "./sqlite.mts";

test("encuadre sin zoom centrado, zoom 1–4 y posiciones acotadas incluso con datos inválidos", () => {
  assert.deepEqual(limitarEncuadre({ escala: 1, x: 1, y: -1 }), encuadreInicial);
  assert.deepEqual(limitarEncuadre({ escala: 2, x: 8, y: -9 }), { escala: 2, x: 1, y: -1 });
  assert.deepEqual(limitarEncuadre({ escala: 8, x: NaN, y: 0.5 }), { escala: 4, x: 0, y: 0.5 });
  assert.deepEqual(limitarEncuadre({ escala: NaN, x: 1, y: -1 }), encuadreInicial);
  for (const valor of [null, "{", "null", "{}", '"foto"']) assert.deepEqual(leerEncuadre(valor), encuadreInicial);
  for (const proporcion of [0.25, 1, 4]) for (const escala of [1, 2, 4]) {
    const g = geometriaFoto(390, 388, proporcion, escala);
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      const v = limitarEncuadre({ escala, x, y });
      assert.ok(-g.x + v.x * g.x <= 0 && -g.x + v.x * g.x + g.ancho >= 390);
      assert.ok(-g.y + v.y * g.y <= 0 && -g.y + v.y * g.y + g.alto >= 388);
    }
  }
});

test("v4 conserva foto, pintura, carrocería y registros de v3; el encuadre persiste sin cambiar otros datos", async () => {
  const { db, sqlite } = abrirMemoria();
  const foto = "d9704334-9c58-4e59-a35a-713dcabb85d9.png";
  try {
    await iniciarDatos(db);
    const carro: Carro = { id: "A", apodo: "Hilux ficticia", marca: "Toyota", modelo: "Hilux", anio: 2024,
      motor: "2.8 L", combustible: "diesel", transmision: null, traccion: null, foto, fotoEncuadre: null, color: "azul", carroceria: "pickup", kmLitroEstimado: null, referenciaConsumoId: null };
    await guardarCarro(db, carro, false, 12345);
    sqlite.exec("ALTER TABLE carros DROP COLUMN referencia_consumo_id; ALTER TABLE carros DROP COLUMN foto_encuadre; ALTER TABLE carros DROP COLUMN transmision; ALTER TABLE carros DROP COLUMN traccion; DROP TABLE ajustes; PRAGMA user_version=3;");
    await iniciarDatos(db); await iniciarDatos(db);
    assert.equal(sqlite.prepare("PRAGMA user_version").get()!.user_version, 7);
    assert.deepEqual({ ...await leerCarro(db, "A") }, carro);
    assert.equal((await leerEventos(db, "A"))[0].odometro, 12345);
    assert.throws(() => sqlite.exec("UPDATE carros SET foto_encuadre='no es json'"), /CHECK/);
    await guardarFotoCarro(db, "A", foto, foto, { escala: 2, x: 1, y: -1 });
    assert.deepEqual(leerEncuadre((await leerCarro(db, "A"))!.fotoEncuadre), { escala: 2, x: 1, y: -1 });
    await assert.rejects(guardarFotoCarro(db, "A", foto, foto, { escala: 5, x: 0, y: 0 }));
    await assert.rejects(guardarFotoCarro(db, "A", null, foto, encuadreInicial), /cambió/);
    assert.equal((await leerCarro(db, "A"))!.apodo, carro.apodo);
    await guardarFotoCarro(db, "A", foto, null, encuadreInicial);
    const sinFoto = (await leerCarro(db, "A"))!;
    assert.equal(sinFoto.foto, null); assert.equal(sinFoto.fotoEncuadre, null);
    assert.equal((await leerEventos(db, "A")).length, 1);
  } finally { sqlite.close(); }
});
