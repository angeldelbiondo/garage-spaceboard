// Servidor MCP del garaje (movil/MCP.md). Solo lectura: lee una copia ZIP por partes desde el disco, la carga en una base en memoria y responde por stdio.
// stdout es el canal JSON-RPC: todo log va a stderr.
import { randomUUID } from "node:crypto";
import { open, type FileHandle } from "node:fs/promises";
import { McpServer, type CallToolResult, type ToolAnnotations } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import type { SQLiteDatabase } from "expo-sqlite";
// ponytail: reutiliza el adaptador node:sqlite de las pruebas; moverlo a src/ si otra herramienta de Node lo necesita.
import { abrirMemoria } from "../pruebas/sqlite.mts";
import { prepararCopia, type RecursosCopia } from "../src/datos/copia.ts";
import type { Almacen, Fuente } from "../src/datos/copia-zip.ts";
import {
  claveTrabajo, dinero, hoyLocal, leerAvisos, leerCarros, leerEventos, preciosAnteriores, tiposEvento,
  type Aviso, type Carro, type Evento, type PrecioAnterior, type TipoEvento,
} from "../src/datos/bitacora.ts";
import { consumoDelCarro, costoPorKm, gastoDelMes, kmEstimado, textoServicio, vencimientos } from "../src/datos/panel.ts";
import { litrosPorCien } from "../src/datos/consumo.ts";
import { hojaDeVida } from "../src/datos/hoja-de-vida.ts";
import { leerViajesDelCarro } from "../src/rutas/datos.ts";
import { recorridosDe } from "../src/rutas/semanal.ts";

export type Garaje = { db: SQLiteDatabase; creada: string }; // creada = datos.creada de la copia (ISO)

type Recorrido = ReturnType<typeof recorridosDe>[number];
type Vencimiento = ReturnType<typeof vencimientos>[number];

/** Error que se devuelve al asistente como respuesta recuperable (isError) sin cortar el servidor. */
class ErrorRecuperable extends Error {}

const numero = new Intl.NumberFormat("es-PA");
const soloLectura: ToolAnnotations = { readOnlyHint: true };
const carroSchema = z.string().optional().describe("Apodo o id del carro. Obligatorio si la copia tiene más de un carro.");
const tiposSchema = Object.keys(tiposEvento) as [TipoEvento, ...TipoEvento[]];

function errorDeArchivo(codigo: "ENOENT" | "EEXIST", ruta: string) {
  return Object.assign(new Error(`${codigo}: ${ruta}`), { code: codigo });
}

/** Almacén en memoria con la semántica que usa prepararCopia: crear falla si la ruta existe; borrar quita lo de dentro. */
function almacenEnMemoria(): Almacen {
  const archivos = new Map<string, Uint8Array>();
  return {
    abrir: async (ruta) => {
      const datos = archivos.get(ruta);
      if (!datos) throw errorDeArchivo("ENOENT", ruta);
      return { tamano: datos.length, leer: async (inicio, cantidad) => datos.slice(inicio, inicio + cantidad), cerrar: () => {} };
    },
    crear: async (ruta) => {
      if (archivos.has(ruta)) throw errorDeArchivo("EEXIST", ruta);
      // ponytail: las fotos no se guardan. prepararCopia solo compara sus nombres y el servidor no las muestra; así una copia con cientos de MB no ocupa RAM.
      const descartar = ruta.includes("/fotos/");
      const partes: Uint8Array[] = [];
      archivos.set(ruta, new Uint8Array());
      return {
        escribir: async (trozo) => { if (!descartar) partes.push(trozo.slice()); },
        cerrar: async () => { archivos.set(ruta, descartar ? new Uint8Array() : new Uint8Array(Buffer.concat(partes))); },
        abortar: async () => { archivos.delete(ruta); },
      };
    },
    borrar: async (ruta) => {
      for (const clave of [...archivos.keys()]) {
        if (clave === ruta || clave.startsWith(`${ruta}/`)) archivos.delete(clave);
      }
    },
  };
}

/** Fuente que lee rangos del ZIP desde el disco con un handle abierto: el archivo nunca entra entero en RAM. */
async function fuenteDeArchivo(archivo: FileHandle): Promise<Fuente> {
  const { size } = await archivo.stat();
  return {
    tamano: size,
    leer: async (inicio, cantidad) => {
      const buffer = new Uint8Array(cantidad);
      const { bytesRead } = await archivo.read(buffer, 0, cantidad, inicio);
      return new Uint8Array(buffer.subarray(0, bytesRead));
    },
    cerrar: () => { void archivo.close(); },
  };
}

/** Valida el ZIP con prepararCopia (mismas reglas que «Restaurar copia») y deja la base en memoria lista. Acepta los bytes o una Fuente que lee del disco. */
export async function cargarGaraje(fuente: Fuente | Uint8Array): Promise<Garaje> {
  const base = abrirMemoria();
  const origen: Fuente = fuente instanceof Uint8Array
    ? { tamano: fuente.length, leer: async (inicio, cantidad) => fuente.slice(inicio, inicio + cantidad), cerrar: () => {} }
    : fuente;
  const recursos: RecursosCopia = {
    almacen: almacenEnMemoria(),
    id: randomUUID,
    temporal: async () => ({ db: base.db, cerrar: async () => {} }),
  };
  const preparada = await prepararCopia(origen, recursos);
  // La copia ya está validada: desde aquí la base solo se lee. El motor rechaza cualquier escritura.
  await base.db.execAsync("PRAGMA query_only = ON");
  return { db: base.db, creada: preparada.datos.creada };
}

// La fecha de la copia es la del día local del equipo, no la de UTC (21:30 del 14 en Panamá es 02:30 del 15 en UTC).
const pie = (creada: string, hoy: string) => `Datos de la copia del ${hoyLocal(new Date(creada))}. Fecha de referencia: ${hoy}.`;

const etiquetaCarro = (carro: Carro) => [carro.marca, carro.modelo, carro.anio].filter(Boolean).join(" ");

/** Elige el carro por id exacto o por apodo (sin mayúsculas ni espacios de los extremos). Nunca adivina. */
function elegirCarro(carros: Carro[], carro?: string): Carro {
  if (!carros.length) throw new ErrorRecuperable("La copia no tiene carros.");
  const apodos = carros.map((c) => c.apodo).join(", ");
  const buscado = carro?.trim();
  if (buscado) {
    const porId = carros.find((c) => c.id === buscado);
    if (porId) return porId;
    const apodo = buscado.toLocaleLowerCase("es");
    const porApodo = carros.filter((c) => c.apodo.trim().toLocaleLowerCase("es") === apodo);
    if (porApodo.length === 1) return porApodo[0];
    if (porApodo.length > 1) {
      const lista = porApodo.map((c) => `${c.apodo} (id: ${c.id})`).join(", ");
      throw new ErrorRecuperable(`Hay ${porApodo.length} carros con el apodo «${buscado}»: ${lista}. Indica el id con «carro».`);
    }
    throw new ErrorRecuperable(`No encontré el carro «${buscado}». Carros en la copia: ${apodos}.`);
  }
  if (carros.length > 1) throw new ErrorRecuperable(`Hay ${carros.length} carros: ${apodos}. Indica cuál con «carro».`);
  return carros[0];
}

async function cargarCarro(db: SQLiteDatabase, carro: string | undefined) {
  const elegido = elegirCarro(await leerCarros(db), carro);
  const [eventos, viajes, avisos] = await Promise.all([
    leerEventos(db, elegido.id), leerViajesDelCarro(db, elegido.id), leerAvisos(db, elegido.id),
  ]);
  return { carro: elegido, eventos, recorridos: recorridosDe(viajes), avisos };
}

/** Vencido: solo el estado, sin «, faltan …» (ya no falta nada). Pendiente: cuánto falta. */
function lineaServicio(vencimiento: Vencimiento, estimado: boolean) {
  const texto = textoServicio(vencimiento, estimado);
  if (texto.estado) return texto.estado;
  return `pendiente${texto.plazo ? `, faltan ${texto.plazo}` : ""}`;
}

function textoListado(carros: Carro[]) {
  if (!carros.length) return "La copia no tiene carros.";
  const cabecera = carros.length === 1 ? "1 carro en la copia:" : `${carros.length} carros en la copia:`;
  const lineas = carros.map((c) => {
    const datos = etiquetaCarro(c);
    return datos ? `- ${c.apodo}: ${datos} (id: ${c.id})` : `- ${c.apodo} (id: ${c.id})`;
  });
  return [cabecera, ...lineas].join("\n");
}

function textoResumen(c: Carro, eventos: Evento[], recorridos: Recorrido[], avisos: Aviso[], hoy: string) {
  const odo = kmEstimado(eventos, recorridos, hoy);
  const gasto = gastoDelMes(eventos, hoy);
  const consumo = consumoDelCarro(eventos, c, hoy);
  const costo = costoPorKm(eventos, c, hoy);
  const proximo = vencimientos(avisos, eventos, hoy, odo.km)[0];
  const datos = etiquetaCarro(c);
  const kilometraje = odo.km === null ? "Kilometraje: sin lectura."
    : odo.estimado && odo.lectura
      ? `Kilometraje: ≈ ${numero.format(odo.km)} km (estimado: tablero ${numero.format(odo.lectura.km)} km + ${numero.format(odo.extraKm)} km de viajes).`
      : `Kilometraje: ${numero.format(odo.km)} km (lectura del tablero).`;
  return [
    `${c.apodo}${datos ? ` (${datos})` : ""}`,
    kilometraje,
    gasto.centavos === null ? "Gasto de este mes: sin gastos registrados."
      : `Gasto de este mes: ${dinero(gasto.centavos)}${gasto.parcial ? " (parcial: hay registros sin monto)" : ""}.`,
    consumo === null ? "Consumo: sin dato."
      : consumo.etiqueta === "medido" ? `Consumo: ${litrosPorCien(consumo.valor)} (medido entre llenos).`
        : `Consumo: ${litrosPorCien(consumo.valor)} (estimado de referencia: ${consumo.referencia.fuente}, ${consumo.referencia.mercado}, ${consumo.referencia.ciclo.toLowerCase()}).`,
    costo === null ? "Costo por km: sin dato."
      : `Costo por km: ${dinero(costo.centavosKm)} (${costo.etiqueta === "medido" ? "medido" : "estimado con el consumo de referencia"}).`,
    proximo ? `Próximo servicio: ${proximo.aviso.titulo}: ${lineaServicio(proximo, odo.estimado)}.` : "Próximo servicio: sin recordatorios.",
  ].join("\n");
}

function textoHistorial(
  c: Carro,
  eventos: Evento[],
  filtro: { tipo?: TipoEvento; desde?: string; hasta?: string; limite: number },
) {
  if (filtro.desde && filtro.hasta && filtro.desde > filtro.hasta) {
    throw new ErrorRecuperable(`«desde» (${filtro.desde}) es posterior a «hasta» (${filtro.hasta}).`);
  }
  const filtrados = eventos.filter((e) => (!filtro.tipo || e.tipo === filtro.tipo)
    && (!filtro.desde || e.fecha >= filtro.desde) && (!filtro.hasta || e.fecha <= filtro.hasta));
  const total = filtrados.length;
  if (!total) return `${c.apodo} no tiene registros con ese filtro.`;
  const etiqueta = total === 1 ? "1 registro" : `${total} registros`;
  const recorte = total > filtro.limite
    ? filtro.limite === 1 ? " (muestro el más reciente)" : ` (muestro los ${filtro.limite} más recientes)`
    : "";
  const lineas = filtrados.slice(0, filtro.limite).map((e) => `- ${e.fecha} · ${tiposEvento[e.tipo]}`
    + (e.titulo ? ` · ${e.titulo}` : "")
    + (e.odometro !== null ? ` · ${numero.format(e.odometro)} km` : "")
    + (e.costo !== null ? ` · ${dinero(e.costo)}` : "")
    + (e.litros ? ` · ${e.litros} L` : ""));
  return [`${etiqueta} de ${c.apodo}${recorte}:`, ...lineas].join("\n");
}

function textoRecordatorios(c: Carro, eventos: Evento[], recorridos: Recorrido[], avisos: Aviso[], hoy: string) {
  const odo = kmEstimado(eventos, recorridos, hoy);
  const lista = vencimientos(avisos, eventos, hoy, odo.km);
  if (!lista.length) return `${c.apodo} no tiene recordatorios activos.`;
  return [`Recordatorios de ${c.apodo}:`, ...lista.map((v) => `- ${v.aviso.titulo}: ${lineaServicio(v, odo.estimado)}`)].join("\n");
}

function textoPrecios(c: Carro, precios: Map<string, PrecioAnterior>, trabajo?: string) {
  const filtro = trabajo ? claveTrabajo(trabajo) : "";
  const lista = [...precios]
    .filter(([clave]) => !filtro || clave.includes(filtro))
    .sort(([a], [b]) => a.localeCompare(b, "es"));
  if (!lista.length) return `No hay precios anotados${filtro ? ` para «${trabajo}»` : ""} en ${c.apodo}.`;
  const lineas = lista.map(([clave, { costo, fecha, total }]) => `- ${clave}: ${dinero(costo)} el ${fecha}`
    + (total !== null && total !== costo ? ` (servicio completo: ${dinero(total)})` : ""));
  return [`Últimos precios en ${c.apodo}:`, ...lineas].join("\n");
}

/** Registra las 6 herramientas de solo lectura. `hoy` fijo para pruebas; por defecto hoyLocal() en cada llamada. */
export function crearServidor(garaje: Garaje, opciones?: { hoy?: string }): McpServer {
  const { db } = garaje;
  const servidor = new McpServer({ name: "garaje", version: "0.1.0" });
  const fechaDeReferencia = () => opciones?.hoy ?? hoyLocal();

  // Error recuperable: isError sin pie. Éxito: el texto termina con la fecha de la copia y la de referencia.
  const ejecutar = async (hoy: string, hacer: () => Promise<string>): Promise<CallToolResult> => {
    try {
      return { content: [{ type: "text", text: `${await hacer()}\n\n${pie(garaje.creada, hoy)}` }] };
    } catch (error) {
      if (error instanceof ErrorRecuperable) return { content: [{ type: "text", text: error.message }], isError: true };
      throw error;
    }
  };

  servidor.registerTool("listar_carros", {
    description: "Lista los carros de la copia: apodo, marca, modelo, año e id.",
    inputSchema: z.object({}),
    annotations: soloLectura,
  }, async () => {
    const hoy = fechaDeReferencia();
    return ejecutar(hoy, async () => textoListado(await leerCarros(db)));
  });

  servidor.registerTool("resumen_del_carro", {
    description: "Kilometraje, gasto del mes, consumo, costo por km y próximo servicio de un carro.",
    inputSchema: z.object({ carro: carroSchema }),
    annotations: soloLectura,
  }, async ({ carro }) => {
    const hoy = fechaDeReferencia();
    return ejecutar(hoy, async () => {
      const { carro: c, eventos, recorridos, avisos } = await cargarCarro(db, carro);
      return textoResumen(c, eventos, recorridos, avisos, hoy);
    });
  });

  servidor.registerTool("historial", {
    description: "Registros del carro del más reciente al más antiguo, con filtros por tipo y fechas.",
    inputSchema: z.object({
      carro: carroSchema,
      tipo: z.string().transform((texto) => texto.toLowerCase()).pipe(z.enum(tiposSchema)).optional()
        .describe("Solo este tipo: mantenimiento, reparacion, combustible, odometro, falla o nota. Sin distinguir mayúsculas."),
      desde: z.iso.date().optional().describe("Fecha inicial incluida, AAAA-MM-DD."),
      hasta: z.iso.date().optional().describe("Fecha final incluida, AAAA-MM-DD."),
      limite: z.number().int().min(1).max(200).optional().describe("Cuántos registros mostrar, de 1 a 200. Por defecto 50."),
    }),
    annotations: soloLectura,
  }, async ({ carro, tipo, desde, hasta, limite }) => {
    const hoy = fechaDeReferencia();
    return ejecutar(hoy, async () => {
      const { carro: c, eventos } = await cargarCarro(db, carro);
      return textoHistorial(c, eventos, { tipo, desde, hasta, limite: limite ?? 50 });
    });
  });

  servidor.registerTool("hoja_de_vida", {
    description: "Historia del carro para el mecánico o un comprador: el mismo texto que Resumen para tu mecánico.",
    inputSchema: z.object({ carro: carroSchema }),
    annotations: soloLectura,
  }, async ({ carro }) => {
    const hoy = fechaDeReferencia();
    return ejecutar(hoy, async () => {
      const { carro: c, eventos, recorridos } = await cargarCarro(db, carro);
      return hojaDeVida(c, eventos, recorridos, hoy);
    });
  });

  servidor.registerTool("recordatorios", {
    description: "Recordatorios activos del carro con su estado y lo que falta.",
    inputSchema: z.object({ carro: carroSchema }),
    annotations: soloLectura,
  }, async ({ carro }) => {
    const hoy = fechaDeReferencia();
    return ejecutar(hoy, async () => {
      const { carro: c, eventos, recorridos, avisos } = await cargarCarro(db, carro);
      return textoRecordatorios(c, eventos, recorridos, avisos, hoy);
    });
  });

  servidor.registerTool("precios_anteriores", {
    description: "Último precio anotado de cada trabajo o pieza del carro, con el total del servicio cuando lo hay.",
    inputSchema: z.object({
      carro: carroSchema,
      trabajo: z.string().optional().describe("Trabajo o pieza a buscar, sin distinguir mayúsculas."),
    }),
    annotations: soloLectura,
  }, async ({ carro, trabajo }) => {
    const hoy = fechaDeReferencia();
    return ejecutar(hoy, async () => {
      const elegido = elegirCarro(await leerCarros(db), carro);
      return textoPrecios(elegido, await preciosAnteriores(db, elegido.id), trabajo);
    });
  });

  return servidor;
}

async function principal() {
  const ruta = process.argv[2] ?? process.env.GARAJE_COPIA;
  if (!ruta) {
    console.error("Falta la copia: npm run mcp -- \"ruta\\a\\Garage Spaceboard AAAA-MM-DD.zip\"");
    process.exit(1);
  }
  let garaje: Garaje;
  let archivo: FileHandle | undefined;
  try {
    archivo = await open(ruta, "r");
    garaje = await cargarGaraje(await fuenteDeArchivo(archivo));
  } catch (error) {
    console.error(`No pude abrir la copia: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  } finally {
    await archivo?.close();
  }
  await crearServidor(garaje).connect(new StdioServerTransport());
}

if (import.meta.main) await principal();
