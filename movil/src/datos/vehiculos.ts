/*
 * Catálogo de marcas y modelos para agregar un carro.
 * Datos: VehiclesDB (CC BY 4.0) + Wikidata (CC0), regenerables con scripts/vehiculos/.
 * Se conserva el orden del paquete: deciles de VehiclesDB primero, resto alfabético.
 * Ninguna fuente cubre todo; la app siempre permite escribir la marca o el modelo.
 */
import type { Carroceria } from "./apariencia.ts";
export type ModeloCrudo = [nombre: string, desde?: number | null, hasta?: number | null, alias?: string | null, carroceria?: Carroceria];
export type DatosVehiculos = { fuente: string; marcas: [marca: string, modelos: ModeloCrudo[]][]; aliasMarcas?: Record<string, string[]> };
export type Modelo = { nombre: string; desde: number | null; hasta: number | null; alias: string[]; carroceria: Carroceria | null };

// Lista curada de marcas comunes en Panamá y la región; se muestran primero y sin buscar.
export const marcasPopulares = [
  "Toyota", "Hyundai", "Kia", "Nissan", "Suzuki", "Mitsubishi", "Honda", "Mazda", "Chevrolet", "Ford",
  "Changan", "Chery", "JAC", "Geely", "BYD", "MG", "Jetour", "Haval", "Great Wall", "Volkswagen",
  "Jeep", "Isuzu", "Subaru", "BMW", "Mercedes-Benz",
];

export function normalizar(texto: string) {
  return texto.normalize("NFKD").replace(/[̀-ͯ'’‘`´]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function coincide(busqueda: string, ...textos: string[]) {
  const q = normalizar(busqueda);
  if (!q) return 0;
  let mejor = 0;
  for (const texto of textos) {
    const t = normalizar(texto);
    if (t === q) return 3;
    if (t.startsWith(q) || t.split(" ").some((palabra) => palabra.startsWith(q))) mejor = Math.max(mejor, 2);
    else if (t.replace(/ /g, "").includes(q.replace(/ /g, ""))) mejor = Math.max(mejor, 1);
  }
  return mejor;
}

export function crearCatalogo(datos: DatosVehiculos) {
  const marcas = new Map(datos.marcas.map(([marca, modelos]) => [marca, modelos]));
  const populares = marcasPopulares.filter((marca) => marcas.has(marca));

  function buscarMarcas(busqueda: string, limite = 40) {
    if (!normalizar(busqueda)) return populares;
    return [...marcas.keys()]
      .map((marca) => [marca, coincide(busqueda, marca, ...(datos.aliasMarcas?.[marca] ?? [])) + (populares.includes(marca) ? 0.5 : 0)] as const)
      .filter(([, puntos]) => puntos >= 1)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limite)
      .map(([marca]) => marca);
  }

  function modelosDe(marca: string): Modelo[] {
    return (marcas.get(marca) ?? []).map(([nombre, desde = null, hasta = null, alias = "", carroceria = null]) => ({
      nombre, desde, hasta, alias: alias ? alias.split("|") : [], carroceria,
    }));
  }

  function buscarModelos(marca: string, busqueda: string, limite = 60) {
    const modelos = modelosDe(marca);
    if (!normalizar(busqueda)) return modelos.slice(0, limite);
    return modelos
      .map((modelo) => [modelo, coincide(busqueda, modelo.nombre, ...modelo.alias)] as const)
      .filter(([, puntos]) => puntos >= 1)
      .sort((a, b) => b[1] - a[1] || a[0].nombre.localeCompare(b[0].nombre))
      .slice(0, limite)
      .map(([modelo]) => modelo);
  }

  return { total: marcas.size, populares, existe: (marca: string) => marcas.has(marca), buscarMarcas, modelosDe, buscarModelos };
}

/** Años que se ofrecen, del más nuevo al más viejo. Usa los años del modelo cuando Wikidata los tiene. */
export function aniosPara(modelo: Pick<Modelo, "desde" | "hasta"> | null, hoy = new Date()) {
  const tope = hoy.getFullYear() + 1;
  const desde = Math.max(1960, modelo?.desde ?? 1980);
  const hasta = Math.min(tope, Math.max(desde, modelo?.hasta ?? tope));
  return Array.from({ length: hasta - desde + 1 }, (_, i) => hasta - i);
}

export const cilindradas = [1.0, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.5, 2.7, 3.0, 3.5, 4.0, 5.0];

/** { litros: 1.5, turbo: true } → "1.5 L turbo". Es el formato que se guarda en carros.motor. */
export function motorTexto(litros: number | null, turbo: boolean) {
  return litros === null ? null : `${litros.toFixed(1)} L${turbo ? " turbo" : ""}`;
}

export function leerMotor(texto: string | null) {
  const partes = texto?.match(/^(\d+(?:\.\d)?) L( turbo)?$/);
  return partes ? { litros: Number(partes[1]), turbo: Boolean(partes[2]) } : { litros: null, turbo: false };
}

/** Nombre visible del carro cuando la persona no le pone apodo. */
export function nombreSugerido(marca: string | null, modelo: string | null) {
  return [marca, modelo].filter(Boolean).join(" ").trim().slice(0, 40);
}
