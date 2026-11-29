import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { fotoModelo } from "../src/datos/foto-modelo.ts";
import { fotosModelos } from "../src/datos/fotos-modelos.ts";

const seleccion = JSON.parse(readFileSync(new URL("../scripts/fotos/seleccion.json", import.meta.url), "utf8"));
const catalogo = JSON.parse(readFileSync(new URL("../src/datos/vehiculos.json", import.meta.url), "utf8"));

test("la selección usa nombres exactos y únicos del catálogo y solo publica fotos aprobadas", () => {
  assert.ok(seleccion.length > 0);
  assert.equal(new Set(seleccion.map((f: { marca: string; modelo: string }) => `${f.marca}/${f.modelo}`)).size, seleccion.length);
  const esperadas = seleccion.filter((f: { foto: unknown }) => f.foto);
  assert.ok(esperadas.length > 0);
  assert.equal(fotosModelos.length, esperadas.length);
  assert.equal(new Set(fotosModelos.map((f) => `${f.marca}/${f.modelo}`)).size, fotosModelos.length);
  for (const fila of seleccion) {
    assert.ok(catalogo.marcas.find(([marca]: [string]) => marca === fila.marca)[1].some(([modelo]: [string]) => modelo === fila.modelo));
    assert.ok(fila.motivo, "también se explica cada descarte");
    const foto = fotoModelo(fila.marca, fila.modelo);
    if (!fila.foto) { assert.equal(foto, null); continue; }
    assert.match(fila.foto.sha1, /^[a-f0-9]{40}$/i);
    assert.equal(foto?.titulo, fila.foto.titulo);
    assert.equal(foto?.autor, fila.foto.autor);
  }
});

test("no confunde modelos, marcas, alias ni registros antiguos sin modelo", () => {
  assert.equal(fotoModelo(null, null), null);
  assert.equal(fotoModelo("Toyota", "CS35 Plus"), null);
  assert.equal(fotoModelo("Changan", "CS35"), null);
  assert.equal(fotoModelo("Marca ficticia", "Modelo ficticio"), null);
  assert.equal(fotoModelo("Geely", "Coolray"), null, "el catálogo guarda Binyue; no se adivinan alias");
  assert.notEqual(fotoModelo("Toyota", "Corolla")?.archivo, fotoModelo("Toyota", "Corolla Cross")?.archivo);
  assert.equal(fotoModelo("Suzuki", "SX4 S-Cross"), null, "el alias no comparte automáticamente la foto de S-Cross");
});

test("cada recurso local tiene atribución, licencia abierta y menos de 150 KB", () => {
  const recursos = readFileSync(new URL("../src/datos/fotos-recursos.ts", import.meta.url), "utf8");
  const creditos = readFileSync(new URL("../assets/carros/CREDITOS.md", import.meta.url), "utf8");
  const activos = readdirSync(new URL("../assets/carros/", import.meta.url)).filter((archivo) => archivo.endsWith(".webp"));
  assert.deepEqual(activos.sort(), fotosModelos.map((foto) => foto.archivo).sort());
  for (const foto of fotosModelos) {
    assert.match(foto.archivo, /^[a-z0-9-]+\.webp$/);
    assert.match(foto.licencia, /^(CC BY(?:-SA)? \d\.\d|CC0|Public domain)$/);
    assert.equal(new URL(foto.ficha).hostname, "commons.wikimedia.org");
    assert.equal(new URL(foto.licenciaUrl).hostname, "creativecommons.org");
    assert.ok(foto.autor.trim());
    assert.ok(statSync(new URL(`../assets/carros/${foto.archivo}`, import.meta.url)).size < 150_000);
    assert.ok(recursos.includes(`require("../../assets/carros/${foto.archivo}")`));
    assert.ok(creditos.includes(foto.autor) && creditos.includes(foto.ficha) && creditos.includes(foto.licenciaUrl));
  }
  assert.ok(creditos.includes("recortada (fondo eliminado) por Garage Spaceboard"));
  const reemplazo = fotoModelo("Toyota", "Fortuner");
  assert.match(reemplazo?.titulo ?? "", /Fortuner.*Colombia/);
  assert.equal("placaAnonimizada" in (reemplazo ?? {}), true);
});
