import type { SQLiteDatabase } from "expo-sqlite";
import { z } from "zod";
import { esquemaActual, iniciarDatos } from "./garaje.ts";
import { hoyLocal } from "./bitacora.ts";
import { esquemaViaje } from "../rutas/datos.ts";
import { ErrorCopia, copiar, guardarZip, leerZip, nombreFoto, type Almacen, type Fuente } from "./copia-zip.ts";

const tablas = ["carros", "recordatorios", "eventos", "items", "fotos", "mensajes_ia", "viajes", "ajustes"] as const;
type Tabla = typeof tablas[number];
type Fila = Record<string, string | number | null>;
export type Conteos = { carros: number; registros: number; items: number; avisos: number; viajes: number; fotos: number };
export type Copia = { formato: "garage-spaceboard-copia"; version: 1; esquema: number; creada: string; conteos: Conteos; tablas: Partial<Record<Tabla, Fila[]>> };
export type RecursosCopia = { almacen: Almacen; id: () => string; temporal: () => Promise<{ db: SQLiteDatabase; cerrar: () => Promise<void> }> };
export type Preparada = { datos: Copia; carpeta: string; fotos: string[] };
const entero = z.number().int().nonnegative();
const estructura = z.object({ formato: z.literal("garage-spaceboard-copia"), version: z.literal(1), esquema: z.number().int().min(1),
  creada: z.iso.datetime({ offset: true }), conteos: z.object({ carros: entero, registros: entero, items: entero, avisos: entero, viajes: entero, fotos: entero }),
  tablas: z.record(z.enum(tablas), z.array(z.record(z.string(), z.union([z.string(), z.number().finite(), z.null()])))),
});

function fotosDe(datos: Copia) {
  const fotos = [...new Set([...(datos.tablas.carros ?? []).map(f => f.foto), ...(datos.tablas.fotos ?? []).map(f => f.archivo)].filter(f => f !== null && f !== undefined))];
  if (fotos.some(f => typeof f !== "string" || !nombreFoto.test(f))) throw new ErrorCopia("danada");
  return (fotos as string[]).sort();
}
function contar(datos: Copia): Conteos {
  return { carros: datos.tablas.carros?.length ?? 0, registros: datos.tablas.eventos?.length ?? 0,
    items: datos.tablas.items?.length ?? 0, avisos: datos.tablas.recordatorios?.length ?? 0, viajes: datos.tablas.viajes?.length ?? 0, fotos: fotosDe(datos).length };
}

export async function leerAjuste(db: SQLiteDatabase, clave: string) {
  return (await db.getFirstAsync<{ valor: string }>("SELECT valor FROM ajustes WHERE clave = ?", clave))?.valor ?? null;
}
export async function guardarAjuste(db: SQLiteDatabase, clave: string, valor: string) {
  await db.runAsync("INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor", clave, valor);
}
export async function conteosActuales(db: SQLiteDatabase): Promise<Conteos> {
  return (await db.getFirstAsync<Conteos>(`SELECT
    (SELECT count(*) FROM carros) AS carros, (SELECT count(*) FROM eventos) AS registros,
    (SELECT count(*) FROM items) AS items, (SELECT count(*) FROM recordatorios) AS avisos,
    (SELECT count(*) FROM viajes) AS viajes,
    (SELECT count(*) FROM (SELECT foto FROM carros WHERE foto IS NOT NULL UNION SELECT archivo FROM fotos)) AS fotos`))!;
}
export async function datosParaCopia(db: SQLiteDatabase): Promise<Copia> {
  const datos: Copia = { formato: "garage-spaceboard-copia", version: 1, esquema: 0, creada: new Date().toISOString(),
    conteos: { carros: 0, registros: 0, items: 0, avisos: 0, viajes: 0, fotos: 0 }, tablas: {} };
  await db.withTransactionAsync(async () => {
    datos.esquema = (await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version"))!.user_version;
    const presentes = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    for (const tabla of tablas.filter(t => presentes.some(p => p.name === t))) {
      // La ruta de Deshacer es local a este teléfono: nunca viaja en una copia.
      datos.tablas[tabla] = await db.getAllAsync<Fila>(tabla === "ajustes" ? "SELECT * FROM ajustes WHERE clave = 'ultima_copia'" : `SELECT * FROM ${tabla}`);
    }
  });
  datos.conteos = contar(datos);
  return datos;
}

async function insertar(db: SQLiteDatabase, datos: Copia) {
  const presentes = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
  const requeridas = tablas.filter(t => presentes.some(p => p.name === t));
  if (Object.keys(datos.tablas).sort().join() !== [...requeridas].sort().join()) throw new ErrorCopia("danada");
  for (const tabla of requeridas) {
    const columnas = await db.getAllAsync<{ name: string; type: string }>(`PRAGMA table_info(${tabla})`);
    for (const fila of datos.tablas[tabla]!) {
      const claves = Object.keys(fila);
      if (!claves.length || claves.some(c => !columnas.some(col => col.name === c))) throw new ErrorCopia("danada");
      for (const { name, type } of columnas) {
        const valor = fila[name];
        if (valor === null || valor === undefined) continue;
        if ((type === "TEXT" && typeof valor !== "string") || (type !== "TEXT" && (typeof valor !== "number" || !Number.isFinite(valor)))
          || (type === "INTEGER" && !Number.isSafeInteger(valor))) throw new ErrorCopia("danada");
        if (name === "fecha" && !z.iso.date().safeParse(valor).success) throw new ErrorCopia("danada");
        if (name === "cada_dias" && Number(valor) > 36_500) throw new ErrorCopia("danada");
        if ((name.endsWith("_km") || name.endsWith("_centavos")) && Number(valor) > 999_999_999) throw new ErrorCopia("danada");
      }
      if (tabla === "ajustes" && (fila.clave !== "ultima_copia" || !z.iso.datetime().safeParse(fila.valor).success)) throw new ErrorCopia("danada");
      if (tabla === "viajes") {
        const viaje = esquemaViaje.parse(JSON.parse(String(fila.resumen)));
        if (viaje.id !== fila.id || viaje.inicioMs !== fila.inicio_ms
          || (viaje.contexto !== undefined && (viaje.contexto?.carroId ?? null) !== (fila.carro_id ?? null))) throw new ErrorCopia("danada");
      }
      await db.runAsync(`INSERT INTO ${tabla} (${claves.join(",")}) VALUES (${claves.map(() => "?").join(",")})`, ...claves.map(c => fila[c]));
    }
  }
  const fk = await db.getAllAsync("PRAGMA foreign_key_check");
  const cruzado = requeridas.includes("eventos") && await db.getFirstAsync("SELECT e.id FROM eventos e JOIN recordatorios r ON r.id = e.recordatorio_id WHERE e.carro_id <> r.carro_id LIMIT 1");
  if (fk.length || cruzado) throw new ErrorCopia("danada");
}

export async function prepararCopia(fuente: Fuente, recursos: RecursosCopia): Promise<Preparada> {
  const carpeta = `copias/${recursos.id()}`;
  let temporal: Awaited<ReturnType<RecursosCopia["temporal"]>> | undefined;
  try {
    const { json, fotos } = await leerZip(fuente, recursos.almacen, carpeta);
    const bruto = JSON.parse(json);
    if (bruto?.formato !== "garage-spaceboard-copia") throw new ErrorCopia("ajena");
    if (bruto.version > 1 || bruto.esquema > esquemaActual) throw new ErrorCopia("nueva");
    // Las tablas son parciales en esquemas antiguos; su conjunto exacto se comprueba contra SQLite.
    const validado = estructura.safeParse({ ...bruto, tablas: { ...Object.fromEntries(tablas.map(t => [t, []])), ...bruto.tablas } });
    if (!validado.success) throw new ErrorCopia("danada");
    const datos = { ...validado.data, tablas: bruto.tablas } as Copia;
    if (Object.keys(datos.tablas).some(t => !tablas.includes(t as Tabla))) throw new ErrorCopia("danada");
    const reales = contar(datos);
    if (Object.keys(reales).some(c => reales[c as keyof Conteos] !== datos.conteos[c as keyof Conteos]) || fotos.sort().join() !== fotosDe(datos).join()) throw new ErrorCopia("danada");
    temporal = await recursos.temporal();
    await iniciarDatos(temporal.db, datos.esquema);
    await temporal.db.withTransactionAsync(async () => { await insertar(temporal!.db, datos); });
    await iniciarDatos(temporal.db);
    const migrada = await datosParaCopia(temporal.db);
    migrada.creada = datos.creada;
    return { datos: migrada, carpeta, fotos };
  } catch (e) {
    await recursos.almacen.borrar(carpeta).catch(() => {});
    if (e instanceof ErrorCopia) throw e;
    throw new ErrorCopia("danada");
  } finally { await temporal?.cerrar(); }
}

export async function guardarCopia(db: SQLiteDatabase, recursos: RecursosCopia) {
  const datos = await datosParaCopia(db);
  const ruta = `exportadas/${recursos.id()}/Garage Spaceboard ${hoyLocal(new Date(datos.creada))}.zip`;
  await guardarZip(recursos.almacen, ruta, datos, fotosDe(datos));
  return { datos, ruta };
}

export async function restaurarCopia(db: SQLiteDatabase, preparada: Preparada, recursos: RecursosCopia, deshacer = false) {
  const actuales = await datosParaCopia(db);
  const anterior = await leerAjuste(db, "copia_previa");
  const carpeta = `copias/${recursos.id()}`;
  const previa = `${carpeta}/copia-previa.zip`;
  const nuevos: string[] = [];
  let terminado = false;
  try {
    if (!deshacer) await guardarZip(recursos.almacen, previa, actuales, fotosDe(actuales));
    const nombres = new Map<string, string>();
    for (const foto of preparada.fotos) {
      const nombre = `${recursos.id()}.${foto.split(".").pop()}`;
      // Crear falla si existe: una foto actual jamás se sobrescribe antes de confirmar SQLite.
      await copiar(recursos.almacen, `${preparada.carpeta}/fotos/${foto}`, `garaje-fotos/${nombre}`);
      nuevos.push(nombre); nombres.set(foto, nombre);
    }
    const datos: Copia = { ...preparada.datos, tablas: { ...preparada.datos.tablas,
      carros: preparada.datos.tablas.carros?.map(f => ({ ...f, foto: f.foto ? nombres.get(String(f.foto))! : null })),
      fotos: preparada.datos.tablas.fotos?.map(f => ({ ...f, archivo: nombres.get(String(f.archivo))! })),
    } };
    await db.withTransactionAsync(async () => {
      for (const tabla of [...tablas].reverse()) await db.execAsync(`DELETE FROM ${tabla}`);
      await insertar(db, datos);
      if (!deshacer) await guardarAjuste(db, "copia_previa", previa);
    });
    terminado = true;
    // La limpieza posterior nunca cambia un éxito confirmado en un supuesto rollback.
    for (const foto of fotosDe(actuales)) await recursos.almacen.borrar(`garaje-fotos/${foto}`).catch(() => {});
    if (anterior) await recursos.almacen.borrar(anterior.slice(0, anterior.lastIndexOf("/"))).catch(() => {});
    return datos.conteos;
  } finally {
    if (!terminado) {
      for (const foto of nuevos) await recursos.almacen.borrar(`garaje-fotos/${foto}`).catch(() => {});
      await recursos.almacen.borrar(carpeta).catch(() => {});
    }
  }
}

export const resumenCopia = (c: Pick<Conteos, "carros" | "registros"> & Partial<Pick<Conteos, "fotos">>) =>
  `${c.carros} ${c.carros === 1 ? "carro" : "carros"}, ${c.registros} ${c.registros === 1 ? "registro" : "registros"}${c.fotos === undefined ? "" : `, ${c.fotos} ${c.fotos === 1 ? "foto" : "fotos"}`}`;
