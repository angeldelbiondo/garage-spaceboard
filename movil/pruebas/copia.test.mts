import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { mkdtemp, mkdir, open, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { zipSync, strToU8 } from "fflate";
import { abrirMemoria } from "./sqlite.mts";
import { iniciarDatos } from "../src/datos/garaje.ts";
import { conteosActuales, datosParaCopia, guardarAjuste, guardarCopia, leerAjuste, prepararCopia, restaurarCopia, resumenCopia, type RecursosCopia } from "../src/datos/copia.ts";
import { ErrorCopia, guardarZip, type Fuente } from "../src/datos/copia-zip.ts";

async function entorno() {
  const carpeta = await mkdtemp(join(tmpdir(), "garaje-copia-"));
  const { db, sqlite } = abrirMemoria(); await iniciarDatos(db);
  const recursos: RecursosCopia = { id: randomUUID,
    temporal: async () => { const t = abrirMemoria(); return { db: t.db, cerrar: async () => t.sqlite.close() }; },
    almacen: {
      abrir: async ruta => { const file = await open(join(carpeta, ruta), "r"); const { size } = await file.stat(); return {
        tamano: size, leer: async (inicio, cantidad) => { const b = Buffer.alloc(cantidad); const r = await file.read(b, 0, cantidad, inicio); return new Uint8Array(b.subarray(0, r.bytesRead)); }, cerrar: () => { void file.close(); },
      }; },
      crear: async ruta => { const p = join(carpeta, ruta); await mkdir(dirname(p), { recursive: true }); const file = await open(p, "wx"); let cerrado = false;
        const cerrar = async () => { if (!cerrado) { await file.close(); cerrado = true; } };
        return { escribir: async trozo => { await file.write(trozo); }, cerrar, abortar: async () => { await cerrar(); await rm(p, { force: true }); } };
      }, borrar: ruta => rm(join(carpeta, ruta), { recursive: true, force: true }),
    },
  };
  const foto = `${randomUUID()}.jpg`;
  async function sembrar(id = "A", conFoto = true) {
    sqlite.prepare("INSERT INTO carros (id,apodo,combustible,creado_ms,foto) VALUES (?,?,'gasolina',1,?)").run(id, id, conFoto ? foto : null);
    sqlite.prepare("INSERT INTO recordatorios (id,carro_id,titulo,fecha,creado_ms) VALUES (?,?,?,'2026-11-15',1)").run(`r-${id}`, id, "Aceite");
    sqlite.prepare("INSERT INTO eventos (id,carro_id,tipo,fecha,creado_ms,recordatorio_id) VALUES (?,?,'mantenimiento','2026-11-15',1,?)").run(`e-${id}`, id, `r-${id}`);
    sqlite.prepare("INSERT INTO items VALUES (?,?,?,5700)").run(`i-${id}`, `e-${id}`, "Aceite y filtro");
    sqlite.prepare("INSERT INTO mensajes_ia VALUES (?,?, 'persona', 'Nota ficticia',1)").run(`m-${id}`, id);
    const viaje = { id: randomUUID(), nombre: "Ruta ficticia", inicioMs: 1, segundos: 60, metros: 200, maximaKmh: 20, origen: "manual", parcial: false, kmLitro: null, precioLitro: null };
    sqlite.prepare("INSERT INTO viajes VALUES (?,1,?,?)").run(viaje.id, JSON.stringify(viaje), id);
    if (conFoto) {
      sqlite.prepare("INSERT INTO fotos VALUES (?,?,?,1)").run(`f-${id}`, `e-${id}`, foto);
      await mkdir(join(carpeta, "garaje-fotos"), { recursive: true }); await writeFile(join(carpeta, "garaje-fotos", foto), Buffer.from("foto ficticia de prueba"));
    }
  }
  return { db, sqlite, recursos, foto, sembrar, carpeta, cerrar: async () => { sqlite.close(); await rm(carpeta, { recursive: true, force: true }); } };
}
const fuente = (bytes: Uint8Array): Fuente => ({ tamano: bytes.length, leer: async (i, n) => bytes.slice(i, i + n), cerrar: () => {} });
const zipDatos = (datos: unknown, fotos: Record<string, Uint8Array> = {}) => zipSync({ "datos.json": strToU8(JSON.stringify(datos)), ...fotos });

test("copia ida y vuelta: todas las tablas, foto compartida una sola vez y sus bytes", async () => {
  const e = await entorno();
  try {
    await e.sembrar(); const inicial = await conteosActuales(e.db);
    e.sqlite.exec("UPDATE carros SET referencia_consumo_id = 'version-ficticia'");
    const original = JSON.parse(String(e.sqlite.prepare("SELECT resumen FROM viajes").get()!.resumen));
    const viaje = { ...original, precioLitro: 1.07, kmLitro: 12,
      contexto: { carroId: "A", apodo: "Apodo anterior", combustible: "gasolina",
        consumo: { tipo: "referencia", anio: 2024, version: "Prueba CVT", mercado: "Ficticio", ciclo: "Combinado", fuente: "Fabricante", url: "https://example.org/version" },
        carga: { id: "carga-borrada-despues", fecha: "1970-01-01" } } };
    e.sqlite.prepare("UPDATE viajes SET resumen = ?").run(JSON.stringify(viaje));
    const incoherente = await datosParaCopia(e.db);
    // Copia.tablas es Partial, así que viajes es opcional en el tipo; esta copia sí trae el viaje sembrado arriba.
    incoherente.tablas.viajes![0].carro_id = null;
    await assert.rejects(prepararCopia(fuente(zipDatos(incoherente)), e.recursos));
    const copia = await guardarCopia(e.db, e.recursos);
    assert.deepEqual({ ...inicial }, { carros: 1, registros: 1, items: 1, avisos: 1, viajes: 1, fotos: 1 });
    e.sqlite.exec("DELETE FROM carros"); await e.recursos.almacen.borrar(`garaje-fotos/${e.foto}`);
    const lista = await prepararCopia(await e.recursos.almacen.abrir(copia.ruta), e.recursos);
    await restaurarCopia(e.db, lista, e.recursos);
    assert.deepEqual(await conteosActuales(e.db), inicial);
    assert.equal(e.sqlite.prepare("SELECT referencia_consumo_id FROM carros").get()!.referencia_consumo_id, "version-ficticia");
    assert.equal(e.sqlite.prepare("SELECT count(*) AS n FROM mensajes_ia").get()!.n, 1);
    assert.deepEqual(JSON.parse(String(e.sqlite.prepare("SELECT resumen FROM viajes").get()!.resumen)), viaje);
    const nombre = e.sqlite.prepare("SELECT foto FROM carros").get()!.foto as string;
    assert.notEqual(nombre, e.foto);
    assert.equal((await readFile(join(e.carpeta, "garaje-fotos", nombre))).toString(), "foto ficticia de prueba");
    assert.equal(e.sqlite.prepare("SELECT archivo FROM fotos").get()!.archivo, nombre);
  } finally { await e.cerrar(); }
});

test("reemplazar otros datos y Deshacer devuelve tablas y fotos previas incluso con IDs coincidentes", async () => {
  const e = await entorno();
  try {
    await e.sembrar(); await guardarAjuste(e.db, "ultima_copia", "2026-11-15T12:00:00.000Z");
    const copia = await guardarCopia(e.db, e.recursos);
    const inicial = await datosParaCopia(e.db);
    e.sqlite.exec("DELETE FROM carros"); await e.sembrar("A", false); await e.sembrar("B", false);
    const previos = await datosParaCopia(e.db);
    const lista = await prepararCopia(await e.recursos.almacen.abrir(copia.ruta), e.recursos);
    await restaurarCopia(e.db, lista, e.recursos);
    assert.deepEqual({ ...await conteosActuales(e.db) }, inicial.conteos);
    const ruta = await leerAjuste(e.db, "copia_previa"); assert.ok(ruta?.endsWith("/copia-previa.zip"));
    const anterior = await prepararCopia(await e.recursos.almacen.abrir(ruta!), e.recursos);
    await restaurarCopia(e.db, anterior, e.recursos, true);
    const actual = await datosParaCopia(e.db);
    assert.deepEqual(actual.conteos, previos.conteos); assert.deepEqual(actual.tablas, previos.tablas);
    assert.equal(await leerAjuste(e.db, "copia_previa"), null);
  } finally { await e.cerrar(); }
});

test("archivo ajeno, nuevo y dañado dejan datos y Deshacer intactos; CRC detecta foto alterada", async () => {
  const e = await entorno();
  try {
    await e.sembrar(); await guardarAjuste(e.db, "copia_previa", "copias/previa/copia-previa.zip");
    const datos = await datosParaCopia(e.db);
    const copia = await guardarCopia(e.db, e.recursos); const bytes = new Uint8Array(await readFile(join(e.carpeta, copia.ruta)));
    const danada = bytes.slice(); const firma = strToU8("foto ficticia de prueba"); const offset = Buffer.from(danada).indexOf(firma); assert.ok(offset > 0); danada[offset] ^= 1;
    const casos: [Uint8Array, string][] = [[zipDatos({ formato: "otra-app" }), "ajena"], [zipDatos({ ...datos, esquema: 999 }), "nueva"], [danada, "danada"], [bytes.slice(0, -8), "danada"],
      [zipDatos({ ...datos, conteos: { ...datos.conteos, fotos: 9 } }), "danada"], [zipDatos(datos), "danada"]];
    for (const [archivo, tipo] of casos) {
      await assert.rejects(prepararCopia(fuente(archivo), e.recursos), err => err instanceof ErrorCopia && err.tipo === tipo);
      assert.deepEqual((await datosParaCopia(e.db)).tablas, datos.tablas);
      assert.equal(await leerAjuste(e.db, "copia_previa"), "copias/previa/copia-previa.zip");
      assert.equal((await readFile(join(e.carpeta, "garaje-fotos", e.foto))).toString(), "foto ficticia de prueba");
    }
  } finally { await e.cerrar(); }
});

test("esquema v2 se migra con los mismos pasos de garaje.ts y conserva su historia", async () => {
  const e = await entorno(), viejo = abrirMemoria();
  try {
    await iniciarDatos(viejo.db, 2);
    viejo.sqlite.exec("INSERT INTO carros (id,apodo,creado_ms) VALUES ('viejo','Mi carro',1); INSERT INTO eventos (id,carro_id,tipo,fecha,odometro_km,creado_ms) VALUES ('lectura','viejo','odometro','2026-11-15',57,1)");
    const datos = await datosParaCopia(viejo.db);
    const lista = await prepararCopia(fuente(zipDatos(datos)), e.recursos);
    await restaurarCopia(e.db, lista, e.recursos);
    const carro = e.sqlite.prepare("SELECT color,carroceria,foto_encuadre,transmision,traccion,referencia_consumo_id FROM carros").get();
    assert.deepEqual({ ...carro }, { color: "plata", carroceria: null, foto_encuadre: null, transmision: null, traccion: null, referencia_consumo_id: null });
    assert.equal(e.sqlite.prepare("SELECT odometro_km FROM eventos").get()!.odometro_km, 57);
    assert.equal(e.sqlite.prepare("PRAGMA user_version").get()!.user_version, 7);
  } finally { viejo.sqlite.close(); await e.cerrar(); }
});

test("fallo después de DELETE revierte todo; fallo de copia previa y colisión de foto conservan el garaje", async () => {
  const e = await entorno();
  try {
    await e.sembrar(); const copia = await guardarCopia(e.db, e.recursos);
    const lista = await prepararCopia(await e.recursos.almacen.abrir(copia.ruta), e.recursos);
    const antes = await datosParaCopia(e.db);
    const run = e.db.runAsync;
    e.db.runAsync = (async (sql: string, ...p: any[]) => { if (sql.startsWith("INSERT INTO items")) throw new Error("Fallo de escritura simulado"); return run(sql, ...p); }) as typeof run;
    await assert.rejects(restaurarCopia(e.db, lista, e.recursos), /simulado/);
    e.db.runAsync = run;
    assert.deepEqual((await datosParaCopia(e.db)).tablas, antes.tablas);
    assert.equal(await leerAjuste(e.db, "copia_previa"), null);
    const id = e.recursos.id; e.recursos.id = () => e.foto.slice(0, -4);
    await assert.rejects(restaurarCopia(e.db, lista, e.recursos), /EEXIST/);
    e.recursos.id = id;
    assert.deepEqual((await datosParaCopia(e.db)).tablas, antes.tablas);
    await e.recursos.almacen.borrar(`garaje-fotos/${e.foto}`);
    await assert.rejects(restaurarCopia(e.db, lista, e.recursos), /ENOENT/);
    assert.deepEqual((await datosParaCopia(e.db)).tablas, antes.tablas);
  } finally { await e.cerrar(); }
});

test("plurales de la copia", () => {
  assert.equal(resumenCopia({ carros: 1, registros: 1, fotos: 1 }), "1 carro, 1 registro, 1 foto");
  assert.equal(resumenCopia({ carros: 0, registros: 2, fotos: 0 }), "0 carros, 2 registros, 0 fotos");
});

test("una copia con tipos SQLite flexibles o fecha imposible se rechaza antes de reemplazar", async () => {
  const e = await entorno();
  try {
    await e.sembrar("A", false); const antes = await datosParaCopia(e.db);
    for (const cambio of [{ cada_dias: "abc" }, { fecha: "2026-99-99" }, { cada_dias: 999999999999999 }]) {
      const datos = { ...antes, tablas: { ...antes.tablas, recordatorios: antes.tablas.recordatorios!.map(r => ({ ...r, ...cambio })) } };
      await assert.rejects(prepararCopia(fuente(zipDatos(datos)), e.recursos), ErrorCopia);
      assert.deepEqual((await datosParaCopia(e.db)).tablas, antes.tablas);
    }
  } finally { await e.cerrar(); }
});

test("el exportador rechaza el exceso de entradas antes de crear un archivo", async () => {
  const e = await entorno();
  try {
    let creado = false;
    const almacen = { ...e.recursos.almacen, crear: async (ruta: string) => { creado = true; return e.recursos.almacen.crear(ruta); } };
    await assert.rejects(guardarZip(almacen, "limite.zip", {}, Array(10000).fill(e.foto)), err => err instanceof ErrorCopia && err.tipo === "limite");
    assert.equal(creado, false);
  } finally { await e.cerrar(); }
});

test("v1 con viaje válido se migra sin inventar un carro", async () => {
  const e = await entorno(), viejo = abrirMemoria();
  try {
    await iniciarDatos(viejo.db, 1);
    const v = { id: randomUUID(), nombre: "Antes del garaje", inicioMs: 1, segundos: null, metros: null, maximaKmh: null, origen: "manual", parcial: true, kmLitro: null, precioLitro: null };
    viejo.sqlite.prepare("INSERT INTO viajes VALUES (?,1,?)").run(v.id, JSON.stringify(v));
    const lista = await prepararCopia(fuente(zipDatos(await datosParaCopia(viejo.db))), e.recursos);
    await restaurarCopia(e.db, lista, e.recursos);
    assert.equal((await conteosActuales(e.db)).viajes, 1); assert.equal((await conteosActuales(e.db)).carros, 0);
    assert.equal(e.sqlite.prepare("SELECT carro_id FROM viajes").get()!.carro_id, null);
  } finally { viejo.sqlite.close(); await e.cerrar(); }
});
