import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { aniosPara, crearCatalogo, crearSiglas, leerMotor, motorTexto, nombreSugerido, normalizar } from "../src/datos/vehiculos.ts";
import { dinero, fechaDMA, fechaLegible, leerFechaDMA, resumirTrabajos } from "../src/datos/bitacora.ts";
import { combinar } from "../scripts/vehiculos/combinar.mts";
import { carrocerias } from "../src/datos/apariencia.ts";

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

test("combina autos, conserva popularidad y formas, une nombres y alias sin colapsar modelos distintos", () => {
  const fuente = {
    v: "ficticio", makes: [["prueba", "Prueba", ["car"]], ["motos", "Motos", ["motorcycle"]]] as [string, string, string[]][],
    models: [["prueba", "b", "B", "car", "sedan"], ["prueba", "a", "A", "car", "suv"],
      ["prueba", "bus", "Bus grande", "bus", null], ["motos", "m", "Moto", "motorcycle", null]] as [string, string, string, string, string | null][],
  };
  const wiki = { fuente: "ficticio", marcas: [["Prueba", [["Prueba B", 2020, null, "Modelo B"], ["C"], ["D"], ["Bus grande"]]], ["Motos", [["Moto"]]]] } as Parameters<typeof combinar>[0];
  const resultado = combinar(wiki, fuente, [{ id: "prueba/a", make_id: "prueba", name: "A", aliases: ["Modelo B"], popularity: { mass_decile: 1 } },
    { id: "prueba/b", make_id: "prueba", name: "B", aliases: ["Prueba B"], popularity: { mass_decile: 3 } }], []);
  assert.deepEqual(resultado.marcas.map(([m]) => m), ["Prueba"]);
  const modelos = crearCatalogo(resultado).modelosDe("Prueba");
  assert.deepEqual(modelos.map((m) => m.nombre), ["A", "B", "C", "D"]);
  assert.equal(modelos[0].carroceria, "suv");
  assert.equal(modelos[1].carroceria, "sedan");
  assert.equal(modelos[1].desde, 2020);
});

test("el paquete es compacto, sin nombres repetidos y conserva la cobertura china", () => {
  assert.ok(readFileSync(new URL("../src/datos/vehiculos.json", import.meta.url)).length < 550_000);
  for (const [marca] of datos.marcas) {
    const modelos = catalogo.modelosDe(marca);
    const claves = modelos.map((m) => normalizar(m.nombre).replaceAll(" ", ""));
    assert.equal(new Set(claves).size, claves.length, marca);
    assert.ok(modelos.every((m) => m.carroceria === null || Object.hasOwn(carrocerias, m.carroceria)), marca);
  }
  for (const nombre of ["CS35 Plus", "Alsvin", "Hunter"]) {
    assert.ok(catalogo.buscarModelos("Changan", nombre).length > 0, nombre);
  }
  assert.ok(catalogo.buscarModelos("Toyota", "Corolla").some((m) => m.nombre === "Corolla"));
  assert.ok(catalogo.buscarMarcas("Chevy").includes("Chevrolet"));
  for (const marca of ["Kamaz", "MAN Truck & Bus", "Mack Trucks"]) assert.equal(catalogo.existe(marca), false);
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

test("las siglas de las marcas populares no se repiten y distinguen las parecidas", () => {
  const vistas = catalogo.populares.map((m) => catalogo.sigla(m));
  assert.equal(new Set(vistas).size, vistas.length, vistas.join(","));
  assert.equal(catalogo.sigla("Chevrolet"), "CH");
  assert.equal(catalogo.sigla("Changan"), "CN");
  assert.equal(catalogo.sigla("Chery"), "CR");
  assert.equal(catalogo.sigla("Mercedes-Benz"), "MB");
  assert.equal(catalogo.sigla("Great Wall"), "GW");
  assert.equal(crearSiglas(["Marca Propia"]).get("Marca Propia"), "MP");
  assert.equal(crearSiglas(["X"]).get("X"), "X");
});
