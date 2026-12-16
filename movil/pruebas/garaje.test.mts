import assert from "node:assert/strict";
import test from "node:test";
import { iniciarDatos, proximoAviso, ultimoCumplimiento } from "../src/datos/garaje.ts";
import { carrocerias, coloresCarro } from "../src/datos/apariencia.ts";
import { tracciones, transmisionesValidas } from "../src/datos/vehiculos.ts";
import { abrirMemoria } from "./sqlite.mts";

test("la versión 2 conserva los viajes de la versión 1 y borra en cascada", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    sqlite.exec(`CREATE TABLE viajes (id TEXT PRIMARY KEY NOT NULL, inicio_ms INTEGER NOT NULL, resumen TEXT NOT NULL);
                 INSERT INTO viajes VALUES ('v1', 1, '{}'); PRAGMA user_version = 1;`);
    await iniciarDatos(db);
    await iniciarDatos(db);
    assert.equal(sqlite.prepare("PRAGMA user_version").get()!.user_version, 7);
    assert.equal(sqlite.prepare("SELECT carro_id FROM viajes WHERE id = 'v1'").get()!.carro_id, null);

    const run = (sql: string) => sqlite.exec(sql);
    run(`INSERT INTO carros (id, apodo, creado_ms) VALUES ('c1', 'Changan', 1)`);
    run(`INSERT INTO recordatorios (id, carro_id, titulo, cada_km, fecha, desde_km, creado_ms)
         VALUES ('r1', 'c1', 'Cambio de aceite', 5000, '2026-06-01', 20000, 1)`);
    run(`INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, costo_centavos, titulo, recordatorio_id, creado_ms)
         VALUES ('e1', 'c1', 'mantenimiento', '2026-11-10', 25000, 8500, 'Servicio de 25,000 km', 'r1', 1)`);
    run(`INSERT INTO items (id, evento_id, descripcion, costo_centavos) VALUES ('i1', 'e1', 'Aceite', 4500), ('i2', 'e1', 'Filtro', 1200)`);
    run(`INSERT INTO fotos (id, evento_id, archivo, creado_ms) VALUES ('f1', 'e1', 'e1-1.jpg', 1)`);
    run(`UPDATE viajes SET carro_id = 'c1' WHERE id = 'v1'`);

    assert.deepEqual({ ...(await ultimoCumplimiento(db, "r1", "2026-12-15")) }, { fecha: "2026-11-10", odometroKm: 25000 });

    assert.throws(() => run(`INSERT INTO eventos (id, carro_id, tipo, fecha, litros, creado_ms)
                             VALUES ('e2', 'c1', 'reparacion', '2026-11-10', 30, 1)`), /CHECK/);
    assert.throws(() => run(`INSERT INTO eventos (id, carro_id, tipo, fecha, creado_ms)
                             VALUES ('e3', 'c1', 'odometro', '2026-11-10', 1)`), /CHECK/);
    assert.throws(() => run(`INSERT INTO eventos (id, carro_id, tipo, fecha, creado_ms)
                             VALUES ('e4', 'c1', 'nota', '10/11/2026', 1)`), /CHECK/);
    assert.throws(() => run(`INSERT INTO eventos (id, carro_id, tipo, fecha, creado_ms)
                             VALUES ('e5', 'no-existe', 'nota', '2026-11-10', 1)`), /FOREIGN KEY/);

    run(`DELETE FROM carros WHERE id = 'c1'`);
    for (const tabla of ["recordatorios", "eventos", "items", "fotos", "viajes"]) {
      assert.equal(sqlite.prepare(`SELECT count(*) AS n FROM ${tabla}`).get()!.n, 0, tabla);
    }
  } finally {
    sqlite.close();
  }
});

test("v3 conserva carros y registros de v2 y restringe color y carrocería", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    sqlite.exec(`ALTER TABLE carros DROP COLUMN referencia_consumo_id; ALTER TABLE carros DROP COLUMN transmision; ALTER TABLE carros DROP COLUMN traccion;
      ALTER TABLE carros DROP COLUMN foto_encuadre; ALTER TABLE carros DROP COLUMN color; ALTER TABLE carros DROP COLUMN carroceria;
      DROP TABLE ajustes; PRAGMA user_version=2;
      INSERT INTO carros (id, apodo, creado_ms) VALUES ('viejo', 'Carro ficticio', 1);
      INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, creado_ms)
      VALUES ('lectura', 'viejo', 'odometro', '2026-11-15', 12345, 1);`);
    await iniciarDatos(db);
    await iniciarDatos(db);
    const fila = sqlite.prepare("SELECT color, carroceria, apodo FROM carros").get()!;
    assert.deepEqual({ ...fila }, { color: "plata", carroceria: null, apodo: "Carro ficticio" });
    assert.equal(sqlite.prepare("SELECT odometro_km FROM eventos").get()!.odometro_km, 12345);
    sqlite.exec("UPDATE carros SET color='azul', carroceria='pickup'");
    assert.throws(() => sqlite.exec("UPDATE carros SET color='transparente'"), /CHECK/);
    assert.throws(() => sqlite.exec("UPDATE carros SET carroceria='bus'"), /CHECK/);
  } finally { sqlite.close(); }
});

test("el próximo aviso parte del último cumplimiento y respeta fecha, km y avisos únicos", () => {
  const aceite = { cadaDias: 180, cadaKm: 5000, fecha: "2026-06-01", desdeKm: 20000 };
  assert.deepEqual(proximoAviso(aceite, null), { fecha: "2026-11-28", km: 25000 });
  assert.deepEqual(proximoAviso(aceite, { fecha: "2026-11-10", odometroKm: 25300 }), { fecha: "2027-05-09", km: 30300 });
  assert.deepEqual(proximoAviso(aceite, { fecha: "2026-11-10", odometroKm: null }), { fecha: "2027-05-09", km: 25000 });

  const llantas = { cadaDias: 30, cadaKm: null, fecha: "2026-12-31", desdeKm: null };
  assert.deepEqual(proximoAviso(llantas, null), { fecha: "2027-01-30", km: null });

  const placa = { cadaDias: null, cadaKm: null, fecha: "2027-03-01", desdeKm: null };
  assert.deepEqual(proximoAviso(placa, null), { fecha: "2027-03-01", km: null });
  assert.equal(proximoAviso(placa, { fecha: "2027-02-20", odometroKm: null }), null);
});

test("H03/H11: el último cumplimiento ignora los registros con fecha posterior a hoy", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    sqlite.exec(`INSERT INTO carros (id, apodo, creado_ms) VALUES ('c2', 'Carro ficticio', 1);
      INSERT INTO recordatorios (id, carro_id, titulo, cada_km, fecha, desde_km, creado_ms)
        VALUES ('r2', 'c2', 'Cambio de aceite', 5000, '2026-06-01', 20000, 1);
      INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, recordatorio_id, creado_ms) VALUES
        ('pasado', 'c2', 'mantenimiento', '2026-11-10', 25000, 'r2', 1),
        ('futuro', 'c2', 'mantenimiento', '2027-11-12', 99000, 'r2', 2)`);
    assert.deepEqual({ ...(await ultimoCumplimiento(db, "r2", "2026-12-15")) }, { fecha: "2026-11-10", odometroKm: 25000 });
    assert.equal(await ultimoCumplimiento(db, "r2", "2026-11-09"), null);
  } finally {
    sqlite.close();
  }
});

function valoresDelCheck(sql: string, columna: string) {
  const coincidencia = new RegExp(`\\b${columna} IN \\(([^)]*)\\)`).exec(sql);
  return coincidencia ? [...coincidencia[1].matchAll(/'([^']*)'/g)].map((valor) => valor[1]) : [];
}

test("H05: los CHECK de carros igualan las listas vivas (agrega una migración para ampliarlas)", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    const sql = sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'carros'").get()!.sql as string;
    const vivas: Record<string, readonly string[]> = {
      color: Object.keys(coloresCarro),
      carroceria: Object.keys(carrocerias),
      transmision: transmisionesValidas,
      traccion: Object.keys(tracciones),
    };
    for (const [columna, lista] of Object.entries(vivas)) {
      assert.deepEqual([...valoresDelCheck(sql, columna)].sort(), [...lista].sort(),
        `Agrega una migración que amplíe el CHECK de ${columna}: una base ya migrada no cambia`);
    }
  } finally {
    sqlite.close();
  }
});

test("H05: una base nueva usa las listas de su migración, no las listas vivas que cambian después", async () => {
  // Simula un cambio de lista en el código: la migración ya escrita no debe recogerlo.
  const futuro = "zz-futuro";
  const colores: Record<string, string> = coloresCarro;
  const carrosImpl: Record<string, string> = carrocerias;
  const traccionesImpl: Record<string, string> = tracciones;
  colores[futuro] = "Futuro";
  carrosImpl[futuro] = "Futuro";
  traccionesImpl[futuro] = "Futuro";
  transmisionesValidas.push(futuro);
  try {
    const { db, sqlite } = abrirMemoria();
    try {
      // Node carga otra copia del módulo usando el query como llave de caché; tsc no resuelve ese specifier, así que el tipo viene de la ruta sin query.
      const rutaViva = "../src/datos/garaje.ts?listas-vivas=1";
      const garajeNuevo: typeof import("../src/datos/garaje.ts") = await import(rutaViva);
      await garajeNuevo.iniciarDatos(db);
      const todo = sqlite.prepare("SELECT group_concat(sql, ' ') AS todo FROM sqlite_master").get()!.todo as string;
      assert.equal(todo.includes(futuro), false, "La migración sigue la lista viva en vez de su literal");
    } finally {
      sqlite.close();
    }
  } finally {
    delete colores[futuro];
    delete carrosImpl[futuro];
    delete traccionesImpl[futuro];
    transmisionesValidas.splice(transmisionesValidas.indexOf(futuro), 1);
  }
});
