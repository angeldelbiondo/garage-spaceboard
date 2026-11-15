import type { SQLiteDatabase } from "expo-sqlite";
import { z } from "zod";
import { proximoAviso, ultimoCumplimiento, type Recordatorio } from "./garaje.ts";

export const tiposEvento = {
  mantenimiento: "Mantenimiento", reparacion: "Reparación", combustible: "Combustible",
  odometro: "Kilometraje / odómetro", falla: "Falla", nota: "Nota",
} as const;
export type TipoEvento = keyof typeof tiposEvento;
export type Carro = { id: string; apodo: string; marca: string | null; modelo: string | null; anio: number | null; motor: string | null; foto: string | null };
export type Item = { descripcion: string; costo: number | null };
export type Evento = {
  id: string; carroId: string; tipo: TipoEvento; fecha: string; odometro: number | null; costo: number | null;
  titulo: string | null; notas: string | null; litros: number | null; lleno: number | null; recordatorioId: string | null;
};
export type DetalleEvento = Evento & { items: Item[]; fotos: string[] };
export type Aviso = Recordatorio & { id: string; carroId: string; titulo: string };
export type AvisoVisible = Aviso & { vence: ReturnType<typeof proximoAviso>; vencido: boolean; faltanKm: number | null };

const columnasCarro = "id, apodo, marca, modelo, anio, motor, foto";
const columnasEvento = `id, carro_id AS carroId, tipo, fecha, odometro_km AS odometro,
  costo_centavos AS costo, titulo, notas, litros, tanque_lleno AS lleno, recordatorio_id AS recordatorioId`;
const columnasAviso = "id, carro_id AS carroId, titulo, cada_dias AS cadaDias, cada_km AS cadaKm, fecha, desde_km AS desdeKm";
const fechaValida = z.iso.date();
const entero = z.number().int().min(0).max(999_999_999);
const texto = (max: number) => z.string().trim().min(1).max(max);
const archivo = z.string().regex(/^[a-f0-9-]{36}\.(jpg|png|webp|heic|gif|avif)$/i);

export function hoyLocal(ahora = new Date()) {
  return [ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

export function cantidad(valor: string, decimales = 0): number | null {
  const limpio = valor.trim().replace(",", ".");
  if (!limpio) return null;
  const patron = decimales ? new RegExp(`^\\d+(?:\\.\\d{1,${decimales}})?$`) : /^\d+$/;
  return patron.test(limpio) && Number.isFinite(Number(limpio)) ? Number(limpio) : NaN;
}

export function centavos(valor: string) {
  const numero = cantidad(valor, 2);
  return numero === null ? null : Math.round(numero * 100);
}

export function totalItems(items: Item[]) {
  return items.some((item) => item.costo !== null) ? items.reduce((suma, item) => suma + (item.costo ?? 0), 0) : null;
}

export function leerCarros(db: SQLiteDatabase) {
  return db.getAllAsync<Carro>(`SELECT ${columnasCarro} FROM carros ORDER BY creado_ms, rowid`);
}

export function leerCarro(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Carro>(`SELECT ${columnasCarro} FROM carros WHERE id=?`, id);
}

export function leerEventos(db: SQLiteDatabase, carroId: string) {
  return db.getAllAsync<Evento>(
    `SELECT ${columnasEvento} FROM eventos WHERE carro_id = ? ORDER BY fecha DESC, creado_ms DESC, rowid DESC`, carroId
  );
}

export async function leerEvento(db: SQLiteDatabase, id: string, carroId: string): Promise<DetalleEvento | null> {
  const evento = await db.getFirstAsync<Evento>(`SELECT ${columnasEvento} FROM eventos WHERE id = ? AND carro_id = ?`, id, carroId);
  if (!evento) return null;
  const items = await db.getAllAsync<Item>(
    "SELECT descripcion, costo_centavos AS costo FROM items WHERE evento_id = ? ORDER BY rowid", id
  );
  const fotos = await db.getAllAsync<{ archivo: string }>(
    "SELECT archivo FROM fotos WHERE evento_id = ? ORDER BY creado_ms, rowid", id
  );
  return { ...evento, items, fotos: fotos.map((foto) => foto.archivo) };
}

export async function odometroActual(db: SQLiteDatabase, carroId: string) {
  const fila = await db.getFirstAsync<{ km: number | null }>(
    "SELECT MAX(odometro_km) AS km FROM eventos WHERE carro_id = ?", carroId
  );
  return fila?.km ?? null;
}

export async function guardarCarro(db: SQLiteDatabase, carro: Carro, editar = false) {
  if (!texto(40).safeParse(carro.apodo).success) throw new Error("Escribe un apodo de hasta 40 caracteres.");
  if (carro.anio !== null && (!Number.isInteger(carro.anio) || carro.anio < 1900 || carro.anio > 2100)) {
    throw new Error("Escribe un año entre 1900 y 2100.");
  }
  archivo.nullable().parse(carro.foto);
  const { id, apodo, marca, modelo, anio, motor, foto } = carro;
  const valores = [apodo.trim(), marca, modelo, anio, motor, foto] as const;
  if (editar) {
    const cambio = await db.runAsync("UPDATE carros SET apodo=?, marca=?, modelo=?, anio=?, motor=?, foto=? WHERE id=?", ...valores, id);
    if (cambio.changes !== 1) throw new Error("Este carro ya no está en tu garaje.");
  } else {
    await db.runAsync(
      "INSERT INTO carros (id, apodo, marca, modelo, anio, motor, foto, creado_ms) VALUES (?,?,?,?,?,?,?,?)",
      id, ...valores, Date.now()
    );
  }
}

export async function guardarEvento(db: SQLiteDatabase, evento: DetalleEvento, editar = false) {
  const { id, carroId, fecha, tipo, odometro, costo, titulo, notas, litros, lleno, recordatorioId, items, fotos } = evento;
  if (!fechaValida.safeParse(fecha).success) throw new Error("Escribe una fecha válida en formato AAAA-MM-DD.");
  if (!Object.hasOwn(tiposEvento, tipo)) throw new Error("El tipo de registro no está disponible.");
  if (!entero.nullable().safeParse(odometro).success || (tipo === "odometro" && odometro === null)) {
    throw new Error("Escribe una lectura válida del odómetro en km.");
  }
  if (!entero.nullable().safeParse(costo).success || (tipo === "combustible" && (costo === null || costo === 0))) {
    throw new Error("Escribe un monto válido en dólares.");
  }
  if (litros !== null && (tipo !== "combustible" || !Number.isFinite(litros) || litros <= 0)) {
    throw new Error("Escribe una cantidad válida de litros.");
  }
  if ((tipo === "nota" || tipo === "falla") && !titulo?.trim() && !notas?.trim()) {
    throw new Error("Escribe qué quieres guardar en la línea de tiempo.");
  }
  if (items.some(({ descripcion, costo }) => !texto(80).safeParse(descripcion).success || !entero.nullable().safeParse(costo).success)) {
    throw new Error("Revisa la descripción y el costo de cada trabajo o pieza.");
  }
  const total = costo ?? totalItems(items);
  if (!entero.nullable().safeParse(total).success) throw new Error("Revisa el costo total.");
  z.array(archivo).parse(fotos);

  await db.withTransactionAsync(async () => {
    if (recordatorioId) {
      const aviso = await db.getFirstAsync<{ cadaKm: number | null }>(
        "SELECT cada_km AS cadaKm FROM recordatorios WHERE id=? AND carro_id=? AND activo=1",
        recordatorioId, carroId
      );
      if (tipo !== "mantenimiento" || !aviso) throw new Error("Elige un recordatorio de este carro.");
      if (aviso.cadaKm !== null && odometro === null) throw new Error("Añade el odómetro para actualizar este recordatorio por km.");
    }
    const valores = [fecha, odometro, total, titulo, notas, litros, lleno, recordatorioId] as const;
    if (editar) {
      const cambio = await db.runAsync(
        `UPDATE eventos SET fecha=?, odometro_km=?, costo_centavos=?, titulo=?, notas=?, litros=?, tanque_lleno=?, recordatorio_id=?
         WHERE id=? AND carro_id=? AND tipo=?`, ...valores, id, carroId, tipo
      );
      if (cambio.changes !== 1) throw new Error("Este registro ya no está en la línea de tiempo.");
      await db.runAsync("DELETE FROM items WHERE evento_id=?", id);
      await db.runAsync("DELETE FROM fotos WHERE evento_id=?", id);
    } else {
      await db.runAsync(
        `INSERT INTO eventos
          (id, carro_id, tipo, fecha, odometro_km, costo_centavos, titulo, notas, litros, tanque_lleno, recordatorio_id, creado_ms)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, id, carroId, tipo, ...valores, Date.now()
      );
    }
    for (const [indice, item] of items.entries()) {
      await db.runAsync(
        "INSERT INTO items (id, evento_id, descripcion, costo_centavos) VALUES (?,?,?,?)",
        `${id}-${indice}`, id, item.descripcion.trim(), item.costo
      );
    }
    for (const foto of fotos) {
      await db.runAsync("INSERT INTO fotos (id, evento_id, archivo, creado_ms) VALUES (?,?,?,?)", foto, id, foto, Date.now());
    }
  });
}

export async function borrarCarro(db: SQLiteDatabase, id: string) {
  let archivos: string[] = [];
  await db.withTransactionAsync(async () => {
    const filas = await db.getAllAsync<{ archivo: string }>(
      `SELECT foto AS archivo FROM carros WHERE id=? AND foto IS NOT NULL
       UNION ALL SELECT f.archivo FROM fotos f JOIN eventos e ON e.id=f.evento_id WHERE e.carro_id=?`, id, id
    );
    await db.runAsync("DELETE FROM carros WHERE id=?", id);
    archivos = filas.map((fila) => fila.archivo);
  });
  return archivos;
}

export async function borrarEvento(db: SQLiteDatabase, id: string, carroId: string) {
  let archivos: string[] = [];
  await db.withTransactionAsync(async () => {
    const filas = await db.getAllAsync<{ archivo: string }>(
      "SELECT f.archivo FROM fotos f JOIN eventos e ON e.id=f.evento_id WHERE e.id=? AND e.carro_id=?", id, carroId
    );
    await db.runAsync("DELETE FROM eventos WHERE id=? AND carro_id=?", id, carroId);
    archivos = filas.map((fila) => fila.archivo);
  });
  return archivos;
}

export function leerAvisos(db: SQLiteDatabase, carroId: string) {
  return db.getAllAsync<Aviso>(
    `SELECT ${columnasAviso} FROM recordatorios WHERE carro_id=? AND activo=1 ORDER BY fecha, creado_ms, rowid`, carroId
  );
}

export async function guardarAviso(db: SQLiteDatabase, aviso: Aviso) {
  const { id, carroId, titulo, cadaDias, cadaKm, fecha, desdeKm } = aviso;
  if (!texto(60).safeParse(titulo).success) throw new Error("Escribe el nombre del recordatorio.");
  if (!fechaValida.safeParse(fecha).success) throw new Error("Escribe una fecha válida en formato AAAA-MM-DD.");
  if ((cadaDias !== null && !z.number().int().min(1).max(36_500).safeParse(cadaDias).success)
    || (cadaKm !== null && (!entero.safeParse(cadaKm).success || cadaKm === 0))) {
    throw new Error("Escribe intervalos positivos en días o km.");
  }
  if (cadaKm !== null && !entero.safeParse(desdeKm).success) throw new Error("Añade el kilometraje de partida.");
  await db.runAsync(
    `INSERT INTO recordatorios (id, carro_id, titulo, cada_dias, cada_km, fecha, desde_km, creado_ms)
     VALUES (?,?,?,?,?,?,?,?)`, id, carroId, titulo.trim(), cadaDias, cadaKm, fecha, desdeKm, Date.now()
  );
}

export async function avisosVisibles(db: SQLiteDatabase, carroId: string, hoy = hoyLocal()): Promise<AvisoVisible[]> {
  const [avisos, kmActual] = await Promise.all([leerAvisos(db, carroId), odometroActual(db, carroId)]);
  const lista = await Promise.all(avisos.map(async (aviso) => {
    const vence = proximoAviso(aviso, await ultimoCumplimiento(db, aviso.id));
    const fecha = vence?.fecha;
    const km = vence?.km;
    const faltanKm = km == null || kmActual === null ? null : km - kmActual;
    return { ...aviso, vence, vencido: (fecha != null && fecha <= hoy) || (faltanKm !== null && faltanKm <= 0), faltanKm };
  }));
  return lista.sort((a, b) => Number(b.vence !== null) - Number(a.vence !== null)
    || Number(b.vencido) - Number(a.vencido)
    || (a.vence?.fecha ?? "9999").localeCompare(b.vence?.fecha ?? "9999")
    || (a.vence?.km ?? Number.MAX_SAFE_INTEGER) - (b.vence?.km ?? Number.MAX_SAFE_INTEGER));
}
