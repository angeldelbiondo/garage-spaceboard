// Solo el JSON compacto se importa en la app; los crudos y los deciles quedan fuera del paquete.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { normalizar, type DatosVehiculos, type ModeloCrudo } from "../../src/datos/vehiculos.ts";
import type { Carroceria } from "../../src/datos/apariencia.ts";

type Minimo = { v: string; makes: [string, string, string[]][]; models: [string, string, string, string, string | null][] };
type ModeloFuente = { id: string; make_id: string; name: string; aliases?: string[]; popularity?: { mass_decile?: number; global_decile?: number } };
type MarcaFuente = { id: string; name: string; aliases?: string[] };
const formas: Record<string, Carroceria> = { sedan: "sedan", suv: "suv", hatchback: "hatchback", pickup: "pickup", coupe: "coupe", convertible: "convertible", roadster: "convertible", mpv: "mpv", wagon: "familiar" };
const clave = (s: string) => normalizar(s).replaceAll(" ", "");
const marcasIguales: Record<string, string> = { changanautomobile: "changan", changan: "changan", mercedes: "mercedesbenz", greatwallmotor: "greatwall", jacmotors: "jac", mantruckbus: "man", ramtrucks: "ram", telotrucks: "telo", huanghaibus: "huanghai", bmwalpina: "alpina" };
const claveMarca = (s: string) => marcasIguales[clave(s)] ?? clave(s);

export function combinar(wiki: DatosVehiculos, min: Minimo, ricos: ModeloFuente[], marcasRicas: MarcaFuente[]): DatosVehiculos {
  const detalles = new Map(ricos.map((r) => [r.id, r]));
  const grupos = new Map<string, { nombre: string; alias: Set<string>; modelos: { fila: ModeloCrudo; nombres: Set<string>; rango: number }[] }>();
  const clavesMarcas = new Map(min.makes.map(([id, nombre]) => [id, claveMarca(nombre)]));
  const soloOtros = new Set(min.makes.filter((r) => !r[2].includes("car")).map((r) => claveMarca(r[1])));
  // Fabricantes industriales del crudo anterior de Wikidata que no aparecen en VehiclesDB.
  for (const marca of ["Kamaz", "Manufacturing Commercial Vehicles", "Youngman", "White Road Commander"]) soloOtros.add(claveMarca(marca));
  const noAutos = new Set(min.models.filter((r) => r[3] !== "car").map((r) => `${clavesMarcas.get(r[0])}/${clave(r[2])}`));
  const autos = new Set(min.models.filter((r) => r[3] === "car").map((r) => `${clavesMarcas.get(r[0])}/${clave(r[2])}`));
  const ids = new Map<string, string>();
  for (const [id, nombre, kinds] of min.makes) {
    if (!kinds.includes("car")) continue;
    const rica = marcasRicas.find((r) => r.id === id);
    const k = claveMarca(nombre);
    ids.set(id, k);
    grupos.set(k, { nombre, alias: new Set(rica?.aliases ?? []), modelos: [] });
  }
  const nombres = (marca: string, nombre: string, alias: string[] = []) => new Set([nombre, ...alias].map((s) => {
    const k = clave(s), m = claveMarca(marca);
    return k.startsWith(m) && k.length > m.length ? k.slice(m.length) : k;
  }).filter(Boolean));
  function agregar(k: string, nombreMarca: string, fila: ModeloCrudo, otros: string[], rango: number) {
    let grupo = grupos.get(k);
    if (!grupo) { grupo = { nombre: nombreMarca, alias: new Set(), modelos: [] }; grupos.set(k, grupo); }
    const ns = nombres(nombreMarca, fila[0], otros);
    const canonico = [...nombres(nombreMarca, fila[0])][0];
    const exactos = grupo.modelos.filter((m) => [...nombres(nombreMarca, m.fila[0])][0] === canonico);
    const porNombre = grupo.modelos.filter((m) => m.nombres.has(canonico));
    const porAlias = grupo.modelos.filter((m) => [...ns].some((n) => m.nombres.has(n)));
    // Los alias de Wikidata incluyen modelos emparentados: no colapsar dos nombres de VehiclesDB.
    const iguales = exactos.length ? exactos : rango < 100 ? [] : porNombre.length === 1 ? porNombre : porAlias.length === 1 ? porAlias : [];
    if (!iguales.length) {
      grupo.modelos.push({ fila, nombres: ns, rango });
      return;
    }
    const base = iguales[0];
    if (k === "changan" && canonico === "hunter" && clave(base.fila[0]) === "f70") {
      otros = [...otros, base.fila[0]];
      base.fila[0] = "Hunter";
    }
    for (const otro of [...iguales.slice(1), { fila, nombres: ns, rango }]) {
      base.rango = Math.min(base.rango, otro.rango);
      for (const n of otro.nombres) base.nombres.add(n);
      const alias = new Set([...(base.fila[3]?.split("|") ?? []), otro.fila[0], ...otros, ...(otro.fila[3]?.split("|") ?? [])]);
      base.fila[3] = [...alias].filter((a) => clave(a) !== clave(base.fila[0])).sort().join("|") || null;
      base.fila[1] = Math.min(...[base.fila[1], otro.fila[1]].filter((n): n is number => n != null)) || null;
      if (!Number.isFinite(base.fila[1])) base.fila[1] = null;
      // Un modelo que sigue vigente no hereda el fin de una generación antigua.
      base.fila[2] = base.fila[2] == null || otro.fila[2] == null ? null : Math.max(base.fila[2], otro.fila[2]);
      base.fila[4] ??= otro.fila[4];
      const pos = grupo.modelos.indexOf(otro);
      if (pos >= 0) grupo.modelos.splice(pos, 1);
    }
  }
  for (const [makeId, modelId, nombre, kind, forma] of min.models) {
    if (kind !== "car" || !ids.has(makeId)) continue;
    const k = ids.get(makeId)!;
    const rica = detalles.get(`${makeId}/${modelId}`);
    const alias = rica?.aliases ?? [];
    agregar(k, grupos.get(k)!.nombre, [nombre, null, null, alias.join("|") || null, forma ? formas[forma] : undefined], alias,
      rica?.popularity?.mass_decile ?? rica?.popularity?.global_decile ?? 99);
  }
  for (const [marca, modelos] of wiki.marcas) {
    const k = claveMarca(marca);
    if (soloOtros.has(k) || (!grupos.has(k) && /\b(bus|buses|truck|trucks|coach|commercial)\b/i.test(marca))) continue;
    for (const original of modelos) {
      const fila = [...original] as ModeloCrudo;
      if (/\b(bus|coach|truck|tractor|motorcycle|transmission|engine|concept|prototype)\b/i.test(fila[0])) continue;
      if (noAutos.has(`${k}/${clave(fila[0])}`) && !autos.has(`${k}/${clave(fila[0])}`)) continue;
      agregar(k, marca, fila, fila[3]?.split("|") ?? [], 100);
    }
  }
  const ordenadas = [...grupos.values()].filter((g) => g.modelos.length).sort((a, b) => clave(a.nombre).localeCompare(clave(b.nombre)));
  return {
    fuente: `VehiclesDB ${min.v}, CC BY 4.0 + Wikidata CC0; combinado, normalizado y filtrado a autos`,
    aliasMarcas: Object.fromEntries(ordenadas.filter((g) => g.alias.size).map((g) => [g.nombre, [...g.alias]])),
    marcas: ordenadas.map((g) => [g.nombre, g.modelos.sort((a, b) => a.rango - b.rango || clave(a.fila[0]).localeCompare(clave(b.fila[0]))).map(({ fila }) => {
      while (fila.length > 1 && fila.at(-1) == null) fila.pop();
      return fila;
    })]),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cache = resolve(process.argv[2] ?? "../test-results/catalogo");
  mkdirSync(cache, { recursive: true });
  const archivos = ["dist/vehicles.min.json", "catalog/car/models.json", "catalog/car/makes.json"];
  const datos: unknown[] = [];
  const huellas: Record<string, string> = {};
  for (const ruta of archivos) {
    const version = datos.length ? `v${(datos[0] as Minimo).v}` : "latest";
    const r = await fetch(`https://cdn.jsdelivr.net/gh/vehiclesdb/vehiclesdb@${version}/${ruta}`);
    if (!r.ok) throw new Error(`VehiclesDB: HTTP ${r.status} (${ruta})`);
    const crudo = await r.text();
    writeFileSync(resolve(cache, ruta.split("/").slice(-2).join("-")), crudo);
    huellas[ruta] = createHash("sha256").update(crudo).digest("hex");
    datos.push(JSON.parse(crudo));
  }
  const wiki = JSON.parse(readFileSync(new URL("./wikidata.json", import.meta.url), "utf8"));
  const salida = combinar(wiki, datos[0] as Minimo, datos[1] as ModeloFuente[], datos[2] as MarcaFuente[]);
  const aviso = await fetch(`https://cdn.jsdelivr.net/gh/vehiclesdb/vehiclesdb@v${(datos[0] as Minimo).v}/ATTRIBUTION.md`);
  if (!aviso.ok) throw new Error(`No se descargó la atribución: HTTP ${aviso.status}`);
  const atribucion = await aviso.text();
  huellas["ATTRIBUTION.md"] = createHash("sha256").update(atribucion).digest("hex");
  writeFileSync(new URL("../../src/datos/VEHICLESDB-ATTRIBUTION.md", import.meta.url), atribucion);
  writeFileSync(new URL("../../src/datos/vehiclesdb-atribucion.json", import.meta.url), JSON.stringify({ texto: atribucion }));
  const json = JSON.stringify(salida);
  writeFileSync(new URL("../../src/datos/vehiculos.json", import.meta.url), json);
  writeFileSync(new URL("./fuentes.json", import.meta.url), JSON.stringify({ version: (datos[0] as Minimo).v, huellas }, null, 2) + "\n");
  console.log(`${salida.marcas.length} marcas, ${salida.marcas.reduce((n, [, ms]) => n + ms.length, 0)} modelos, ${Buffer.byteLength(json)} bytes`);
}
