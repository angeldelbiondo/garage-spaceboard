import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { aniosPara, crearCatalogo, leerMotor, motorTexto, nombreSugerido, normalizar } from "../src/datos/vehiculos.ts";
import { dinero, fechaDMA, fechaLegible, leerFechaDMA, resumirTrabajos } from "../src/datos/bitacora.ts";

const datos = JSON.parse(readFileSync(new URL("../src/datos/vehiculos.json", import.meta.url), "utf8"));
const catalogo = crearCatalogo(datos);

test("el catálogo trae las marcas populares y encuentra modelos por nombre o alias", () => {
  assert.ok(catalogo.total > 500, "cientos de marcas");
  assert.equal(catalogo.populares.length >= 20, true, "casi todas las populares existen en los datos");
  for (const marca of ["Toyota", "Hyundai", "Kia", "Changan", "Chery", "Geely", "BYD", "Jetour"]) {
    assert.ok(catalogo.existe(marca), marca);
  }
  assert.equal(catalogo.buscarMarcas("chang")[0], "Changan");
  assert.equal(catalogo.buscarMarcas("mercedes")[0], "Mercedes-Benz");
  assert.ok(catalogo.buscarModelos("Changan", "cs35").some((m) => m.nombre === "CS35 Plus"));
  assert.ok(catalogo.buscarModelos("Hyundai", "elantra").length > 0, "Elantra aparece por alias");
  assert.equal(catalogo.buscarModelos("Toyota", "Corolla")[0].nombre.startsWith("Corolla"), true);
  assert.deepEqual(catalogo.buscarModelos("Marca que no existe", "x"), []);
  assert.equal(normalizar("  Cee’d  "), "ceed");
});

test("años, motor, nombre y fechas legibles", () => {
  const hoy = new Date("2026-11-15T12:00:00");
  assert.deepEqual(aniosPara({ desde: 2018, hasta: 2020 }, hoy), [2020, 2019, 2018]);
  assert.equal(aniosPara(null, hoy)[0], 2027);
  assert.equal(aniosPara(null, hoy).at(-1), 1980);
  assert.equal(motorTexto(1.5, true), "1.5 L turbo");
  assert.equal(motorTexto(2, false), "2.0 L");
  assert.equal(motorTexto(null, true), null);
  assert.deepEqual(leerMotor("1.5 L turbo"), { litros: 1.5, turbo: true });
  assert.deepEqual(leerMotor("motor raro"), { litros: null, turbo: false });
  assert.equal(nombreSugerido("Changan", "CS35 Plus"), "Changan CS35 Plus");
  assert.equal(fechaLegible("2026-11-12"), "12 nov 2026");
  assert.equal(leerFechaDMA("12/11/2026"), "2026-11-12");
  assert.equal(leerFechaDMA("1/2/2027"), "2027-02-01");
  assert.equal(leerFechaDMA("31/02/2026"), null);
  assert.equal(leerFechaDMA("2026-11-12"), null);
  assert.equal(fechaDMA("2026-11-12"), "12/11/2026");
  assert.equal(resumirTrabajos([{ descripcion: "Cambio de aceite", costo: null }, { descripcion: "Filtro de aceite", costo: null }]),
    "Cambio de aceite y filtro de aceite");
  assert.equal(resumirTrabajos([{ descripcion: "A", costo: null }, { descripcion: "B", costo: null }, { descripcion: "C", costo: null }]),
    "A y 2 trabajos más");
  assert.equal(resumirTrabajos([]), null);
  assert.equal(dinero(5700), "$57.00");
  assert.equal(dinero(125000), "$1,250.00");
});
