import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { generacionPara, etiquetaMotor, nombreGeneracion, claveTransmision, transmisionTexto, normalizar, transmisionesValidas, tracciones, type Especificaciones } from "../src/datos/vehiculos.ts";
import { guardarCarro, leerCarro, leerEventos, type Carro } from "../src/datos/bitacora.ts";
import { iniciarDatos } from "../src/datos/garaje.ts";
import { abrirMemoria } from "./sqlite.mts";
import { especificacionesDe } from "../src/datos/especificaciones-carga.ts";

const datos = JSON.parse(readFileSync(new URL("../src/datos/especificaciones.json", import.meta.url), "utf8")) as Especificaciones & { archivos?: Record<string, string> };
for (const archivo of Object.values(datos.archivos ?? {})) Object.assign(datos.modelos,
  JSON.parse(readFileSync(new URL(`../src/datos/${archivo}`, import.meta.url), "utf8")));

test("el cargador consulta la marca pedida y admite nombres manuales sin ejecutar propiedades heredadas", () => {
  const anterior = globalThis.require;
  const archivos: string[] = [];
  const cargar = createRequire(new URL("../src/datos/especificaciones-carga.ts", import.meta.url));
  globalThis.require = ((ruta: string) => { archivos.push(ruta); return cargar(ruta); }) as NodeJS.Require;
  try {
    assert.ok(generacionPara(especificacionesDe("Toyota"), "Toyota", "Hilux", 2020));
    for (const marca of [null, "Marca ficticia", "__proto__", "constructor"]) {
      assert.equal(generacionPara(especificacionesDe(marca), marca, "X", 2020), null);
    }
    if (datos.archivos) assert.deepEqual(archivos.filter((r) => r.startsWith("./especificaciones/")), ["./especificaciones/toyota.json"]);
  } finally { globalThis.require = anterior; }
});

test("las fuentes corresponden al mismo modelo y el piloto tiene al menos 80 % de cobertura", () => {
  const piloto = JSON.parse(readFileSync(new URL("../scripts/fotos/seleccion.json", import.meta.url), "utf8")) as { marca: string; modelo: string }[];
  assert.ok(piloto.filter((m) => datos.modelos[`${m.marca}|${m.modelo}`]?.generaciones.some((g) => g.motores.length)).length / piloto.length >= 0.8);
  for (const [modelo, dato] of Object.entries(datos.modelos)) {
    for (const g of dato.generaciones) {
      const url = new URL(g.url ?? dato.url);
      assert.equal(url.origin, "https://en.wikipedia.org");
      const titulo = decodeURIComponent(url.pathname.slice(6)).replaceAll("_", " ");
      const nombre = modelo.replace("|", " ");
      assert.ok(normalizar(titulo) === normalizar(nombre) || (!nombre.includes("(")
        && normalizar(titulo.replace(/\s*\([^)]*\)\s*$/, "")) === normalizar(nombre)), modelo);
      assert.ok(Number.isInteger(g.revid ?? dato.revid));
      assert.ok(Number.isInteger(g.desde) && (g.hasta === null || g.hasta >= g.desde), modelo);
      for (const m of g.motores) {
        assert.ok(m.litros === null || m.litros >= 0.3 && m.litros <= 12);
        assert.ok(m.combustible === null || ["gasolina", "diesel", "hibrido", "electrico"].includes(m.combustible));
      }
      for (const caja of g.transmisiones) assert.ok(transmisionesValidas.includes(claveTransmision(caja)), `${modelo}: ${JSON.stringify(caja)}`);
      for (const t of g.traccion) assert.ok(Object.hasOwn(tracciones, t));
    }
  }
});

test("Hilux 2020 ofrece motores de octava generación; solapamientos y años fuera de rango", () => {
  const g = generacionPara(datos, "Toyota", "Hilux", 2020)!;
  assert.match(g.nombre, /Eighth/);
  assert.ok(g.revid > 0);
  assert.ok(g.motores.some((m) => m.litros === 2.4 && m.combustible === "diesel" && m.turbo));
  const motor = g.motores.find((m) => m.litros === 2.4)!;
  assert.equal(etiquetaMotor(motor), "2.4 L diésel turbo · 4 cil.");
  assert.equal(nombreGeneracion(g.nombre), "8.ª generación");
  assert.equal(nombreGeneracion("Fourteenth generation (P702)"), "14.ª generación (P702)");
  assert.equal(nombreGeneracion("Second-generation"), "2.ª generación");
  assert.equal(nombreGeneracion("12th generation"), "12.ª generación");
  assert.equal(generacionPara(datos, "Toyota", "Hilux", null), null);
  assert.equal(generacionPara(datos, "Toyota", "Hilux", 1900), null);
  assert.equal(generacionPara(datos, "Marca ficticia", "Otro", 2020), null);
  assert.equal(transmisionTexto(claveTransmision({ tipo: "manual", velocidades: 6 })), "Manual 6 vel.");
  const superpuesto: Especificaciones = { fuente: "prueba", generada: "2026-11-15", modelos: { "Prueba|A": { url: "https://example.com", revid: 1, generaciones: [
    { nombre: "vieja", desde: 2000, hasta: 2020, motores: [], transmisiones: [], traccion: [] },
    { nombre: "nueva", desde: 2010, hasta: 2020, motores: [], transmisiones: [], traccion: [] },
  ] } } };
  assert.equal(generacionPara(superpuesto, "Prueba", "A", 2015)?.nombre, "nueva");
});

test("v5 conserva todo el carro y sus registros de v4, permite null y restringe caja/tracción", async () => {
  const { db, sqlite } = abrirMemoria();
  const carro: Carro = { id: "hilux", apodo: "Hilux ficticia", marca: "Toyota", modelo: "Hilux", anio: 2020,
    motor: "2.4 L turbo", combustible: "diesel", foto: null, fotoEncuadre: null, color: "azul", carroceria: "pickup", kmLitroEstimado: null, referenciaConsumoId: null, transmision: null, traccion: null };
  try {
    await iniciarDatos(db); await guardarCarro(db, carro, false, 18250);
    sqlite.exec("ALTER TABLE carros DROP COLUMN referencia_consumo_id; ALTER TABLE carros DROP COLUMN transmision; ALTER TABLE carros DROP COLUMN traccion; DROP TABLE ajustes; PRAGMA user_version=4;");
    await iniciarDatos(db); await iniciarDatos(db);
    assert.equal(sqlite.prepare("PRAGMA user_version").get()!.user_version, 7);
    assert.deepEqual({ ...await leerCarro(db, carro.id) }, carro);
    assert.equal((await leerEventos(db, carro.id))[0].odometro, 18250);
    await guardarCarro(db, { ...carro, transmision: "manual-6", traccion: "4x4" }, true);
    assert.equal((await leerCarro(db, carro.id))?.transmision, "manual-6");
    assert.equal((await leerCarro(db, carro.id))?.traccion, "4x4");
    assert.throws(() => sqlite.exec("UPDATE carros SET transmision='cualquiera'"), /CHECK/);
    assert.throws(() => sqlite.exec("UPDATE carros SET traccion='inventada'"), /CHECK/);
    await assert.rejects(guardarCarro(db, { ...carro, transmision: "cualquiera" }, true), /transmisión/);
  } finally { sqlite.close(); }
});
