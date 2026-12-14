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

/** Sigla de dos letras para la insignia. Las populares nunca se repiten entre sí. */
export function crearSiglas(ordenadas: string[]) {
  const usadas = new Set<string>();
  const siglas = new Map<string, string>();
  for (const marca of ordenadas) {
    const limpia = normalizar(marca).toUpperCase();
    const palabras = limpia.split(" ").filter(Boolean);
    const [primera = "?", ...resto] = (palabras[0] ?? "?").split("");
    const consonantes = resto.filter((l) => !"AEIOU".includes(l));
    const vocales = resto.filter((l) => "AEIOU".includes(l));
    const candidatas = [
      ...(palabras.length > 1 ? [palabras[0][0] + palabras[1][0]] : []),
      ...[...consonantes, ...vocales].map((l) => primera + l),
      primera,
    ];
    const sigla = candidatas.find((c) => !usadas.has(c)) ?? candidatas[0];
    usadas.add(sigla);
    siglas.set(marca, sigla);
  }
  return siglas;
}

export function crearCatalogo(datos: DatosVehiculos) {
  const marcas = new Map(datos.marcas.map(([marca, modelos]) => [marca, modelos]));
  const populares = marcasPopulares.filter((marca) => marcas.has(marca));
  const siglas = crearSiglas([...populares, ...[...marcas.keys()].filter((m) => !populares.includes(m))]);
  const sigla = (marca: string) => siglas.get(marca) ?? crearSiglas([marca]).get(marca)!;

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

  return { total: marcas.size, populares, existe: (marca: string) => marcas.has(marca), sigla, buscarMarcas, modelosDe, buscarModelos };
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
  const partes = texto?.trim().match(/^(\d+(?:[.,]\d+)?)\s*l(?:\s+(turbo))?$/i);
  return partes ? { litros: Number(partes[1].replace(",", ".")), turbo: Boolean(partes[2]) } : { litros: null, turbo: false };
}

export type MotorReal = { litros: number | null; cilindros: number | null; combustible: "gasolina" | "diesel" | "hibrido" | "electrico" | null; turbo: boolean; codigo?: string; hp?: number; kW?: number };
export const tiposTransmision = { manual: "Manual", automatica: "Automática", cvt: "CVT", dct: "Doble embrague", "e-cvt": "e-CVT" } as const;
export type Caja = { tipo: keyof typeof tiposTransmision; velocidades: number | null };
export function claveTransmision(caja: Caja) { return `${caja.tipo}${caja.velocidades === null ? "" : `-${caja.velocidades}`}`; }
export const transmisionesValidas = Object.keys(tiposTransmision).flatMap((tipo) => [tipo, ...Array.from({ length: 12 }, (_, i) => `${tipo}-${i + 1}`)]);
export function transmisionTexto(valor: string) {
  const partes = valor.match(/^(manual|automatica|cvt|dct|e-cvt)(?:-(\d+))?$/);
  return partes ? `${tiposTransmision[partes[1] as Caja["tipo"]]}${partes[2] ? ` ${partes[2]} vel.` : ""}` : valor;
}
export const tracciones = { delantera: "4x2 delantera", trasera: "4x2 trasera", "4x4": "4x4", awd: "AWD" } as const;
export type Traccion = keyof typeof tracciones;
export type Generacion = { nombre: string; desde: number; hasta: number | null; motores: MotorReal[]; transmisiones: Caja[]; traccion: Traccion[]; url?: string; revid?: number };
export type Especificaciones = { fuente: string; generada: string; modelos: Record<string, { url: string; revid: number; generaciones: Generacion[] }> };

/** Solapamientos de mercados: gana el inicio más reciente; fuera del rango no se ofrecen specs. */
export function generacionPara(datos: Especificaciones, marca: string | null, modelo: string | null, anio: number | null) {
  const fuente = datos.modelos[`${marca}|${modelo}`];
  if (!fuente || anio === null) return null;
  const generacion = fuente.generaciones.filter((g) => g.desde <= anio && (g.hasta === null || anio <= g.hasta))
    .sort((a, b) => b.desde - a.desde)[0];
  return generacion ? { ...generacion, url: generacion.url ?? fuente.url, revid: generacion.revid ?? fuente.revid } : null;
}

export function nombreGeneracion(nombre: string) {
  const ordinales = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
  return nombre.replace(/\b([a-z]+)[ -]generation\b/gi, (texto, ordinal: string) => {
    const indice = ordinales.indexOf(ordinal.toLowerCase());
    return indice < 0 ? texto : `${indice + 1}.ª generación`;
  }).replace(/\b(\d+)(?:st|nd|rd|th)[ -]generation\b/gi, "$1.ª generación");
}

export function etiquetaMotor(motor: MotorReal) {
  const fuel = { gasolina: "gasolina", diesel: "diésel", hibrido: "híbrido", electrico: "eléctrico" };
  return [motor.litros === null ? null : `${motor.litros.toFixed(1)} L`, motor.combustible ? fuel[motor.combustible] : null,
    motor.turbo ? "turbo" : null].filter(Boolean).join(" ") + (motor.cilindros ? ` · ${motor.cilindros} cil.` : "");
}

/** Nombre visible del carro cuando la persona no le pone apodo. */
export function nombreSugerido(marca: string | null, modelo: string | null) {
  return [marca, modelo].filter(Boolean).join(" ").trim().slice(0, 40);
}
