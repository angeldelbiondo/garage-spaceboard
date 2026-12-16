import type { SQLiteDatabase } from "expo-sqlite";
import { z } from "zod";
import { proximoAviso, ultimoCumplimiento, type Recordatorio } from "./garaje.ts";
import { carrocerias, coloresCarro, type Carroceria, type ColorCarro } from "./apariencia.ts";
import { limitarEncuadre, type Encuadre } from "./encuadre.ts";
import { transmisionesValidas, tracciones, type Traccion } from "./vehiculos.ts";

export const tiposEvento = {
  mantenimiento: "Mantenimiento", reparacion: "Reparación", combustible: "Combustible",
  odometro: "Kilometraje", falla: "Falla", nota: "Nota",
} as const;
export type TipoEvento = keyof typeof tiposEvento;
export const combustibles = { gasolina: "Gasolina", diesel: "Diésel", hibrido: "Híbrido", electrico: "Eléctrico" } as const;
export type Combustible = keyof typeof combustibles;
export type Carro = {
  id: string; apodo: string; marca: string | null; modelo: string | null; anio: number | null; motor: string | null;
  combustible: Combustible; foto: string | null; fotoEncuadre: string | null;
  color: ColorCarro; carroceria: Carroceria | null; kmLitroEstimado: number | null; referenciaConsumoId: string | null;
  transmision: string | null; traccion: Traccion | null;
};
export type Item = { descripcion: string; costo: number | null };
export type Evento = {
  id: string; carroId: string; tipo: TipoEvento; fecha: string; odometro: number | null; costo: number | null;
  titulo: string | null; notas: string | null; litros: number | null; lleno: number | null; recordatorioId: string | null;
};
export type DetalleEvento = Evento & { items: Item[]; fotos: string[] };
export type Aviso = Recordatorio & { id: string; carroId: string; titulo: string };
export type AvisoVisible = Aviso & { vence: ReturnType<typeof proximoAviso>; vencido: boolean; faltanKm: number | null };

const columnasCarro = "id, apodo, marca, modelo, anio, motor, combustible, transmision, traccion, foto, foto_encuadre AS fotoEncuadre, color, carroceria, km_litro_estimado AS kmLitroEstimado, referencia_consumo_id AS referenciaConsumoId";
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

export function sumarDias(fecha: string, dias: number) {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

const cifra = new Intl.NumberFormat("es-PA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Dólares como se escriben en Panamá: 5700 → "$57.00"; 125000 → "$1,250.00". Un valor no finito → "—", nunca "$NaN". */
export function dinero(centavos: number) {
  return Number.isFinite(centavos) ? `$${cifra.format(centavos / 100)}` : "—";
}

const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
/** "2026-11-12" → "12 nov 2026", como se lee en Panamá. */
export function fechaLegible(fecha: string) {
  const [a, m, d] = fecha.split("-").map(Number);
  return a && m && d ? `${d} ${meses[m - 1]} ${a}` : fecha;
}

/** "12/11/2026" (día/mes/año) → "2026-11-12"; null si la fecha no existe. */
export function leerFechaDMA(texto: string) {
  const partes = texto.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!partes) return null;
  const iso = `${partes[3]}-${partes[2].padStart(2, "0")}-${partes[1].padStart(2, "0")}`;
  return fechaValida.safeParse(iso).success ? iso : null;
}

export function fechaDMA(fecha: string) {
  const [a, m, d] = fecha.split("-");
  return a && m && d ? `${d}/${m}/${a}` : "";
}

/** Título de la línea de tiempo a partir de los trabajos: "Cambio de aceite y filtro de aceite". */
export function resumirTrabajos(items: Item[]) {
  const nombres = items.map((item) => item.descripcion.trim()).filter(Boolean);
  if (!nombres.length) return null;
  const texto = nombres.length === 1 ? nombres[0]
    : nombres.length === 2 ? `${nombres[0]} y ${nombres[1].charAt(0).toLowerCase()}${nombres[1].slice(1)}`
    : `${nombres[0]} y ${nombres.length - 1} trabajos más`;
  return texto.length <= 80 ? texto : `${nombres[0].slice(0, 60)} y más`;
}

export const MENSAJE_MONTO = "Revisa los montos: usa números como 45.50.";

/**
 * Lo que la persona escribe en un campo numérico: null si está vacío; lanza MENSAJE_MONTO si no es un número válido.
 * Acepta miles con coma, formato de Panamá («1,250.00», «1,250»). Con 3 decimales (litros) la coma sigue siendo decimal: «3,125» = 3.125.
 */
export function cantidad(valor: string, decimales = 0): number | null {
  const texto = valor.trim();
  if (!texto) return null;
  const miles = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(texto) && (texto.includes(".") || decimales < 3);
  const limpio = miles ? texto.replace(/,/g, "") : texto.replace(",", ".");
  const patron = decimales ? new RegExp(`^\\d+(?:\\.\\d{1,${decimales}})?$`) : /^\d+$/;
  if (!patron.test(limpio)) throw new Error(MENSAJE_MONTO);
  return Number(limpio);
}

/** true si el texto está vacío o es una cantidad válida. No lanza. */
export function montoValido(valor: string, decimales = 0) {
  try {
    cantidad(valor, decimales);
    return true;
  } catch {
    return false;
  }
}

/** Para pantallas que muestran su propio aviso: null si está vacío o no es válido, sin lanzar. */
export function cantidadSegura(valor: string, decimales = 0) {
  return montoValido(valor, decimales) ? cantidad(valor, decimales) : null;
}

export function centavos(valor: string) {
  const numero = cantidad(valor, 2);
  return numero === null ? null : Math.round(numero * 100);
}

/** Centavos para pantallas: null si está vacío o no es válido, sin lanzar. */
export function centavosSeguros(valor: string) {
  return montoValido(valor, 2) ? centavos(valor) : null;
}

export function totalItems(items: Item[]) {
  return items.some((item) => item.costo !== null) ? items.reduce((suma, item) => suma + (item.costo ?? 0), 0) : null;
}

/**
 * Al quitar un trabajo y quedar uno solo con monto, su casilla de monto se oculta y su monto pasa al total para no perderlo.
 * Si el total estaba vacío o era la suma de los trabajos anteriores, pasa sin aviso. Si era otro valor escrito a mano,
 * también pasa y `ajustado` es true para avisarlo, salvo que ya fuera el monto que queda (el total no cambia de valor).
 * Sin monto en el trabajo que queda, o si quedan varios, el total no se toca.
 */
export function totalTrasQuitar(total: string, anteriores: { costo: string }[], restantes: { costo: string }[]) {
  const [unico] = restantes;
  if (restantes.length !== 1 || centavosSeguros(unico.costo) === null) return { total, ajustado: false };
  const suma = totalItems(anteriores.map(({ costo }) => ({ descripcion: "", costo: centavosSeguros(costo) })));
  const vacio = total.trim() === "";
  const escrito = centavosSeguros(total);
  return { total: unico.costo, ajustado: !vacio && escrito !== suma && escrito !== centavosSeguros(unico.costo) };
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

export function leerUltimaCarga(db: SQLiteDatabase, carroId: string, hoy = hoyLocal()) {
  return db.getFirstAsync<{ fecha: string; costo: number; litros: number | null }>(
    `SELECT fecha, costo_centavos AS costo, litros FROM eventos
     WHERE carro_id = ? AND tipo = 'combustible' AND fecha <= ? AND costo_centavos > 0
     ORDER BY fecha DESC, creado_ms DESC, rowid DESC LIMIT 1`,
    carroId, hoy
  );
}

export function leerCargasAntes(db: SQLiteDatabase, carroId: string, fecha: string, inicioMs: number | null) {
  return db.getAllAsync<Evento>(
    "SELECT " + columnasEvento + " FROM eventos WHERE carro_id = ? AND tipo = 'combustible'"
    + " AND (fecha < ? OR (fecha = ? AND ? IS NOT NULL))"
    + " AND (? IS NULL OR creado_ms <= ?) ORDER BY fecha DESC, creado_ms DESC, rowid DESC",
    carroId, fecha, fecha, inicioMs, inicioMs, inicioMs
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

/** Lectura más alta del tablero hasta hoy: las de fecha posterior no cuentan, igual que en `kmActual`. */
export async function odometroActual(db: SQLiteDatabase, carroId: string, hoy = hoyLocal()) {
  const fila = await db.getFirstAsync<{ km: number | null }>(
    "SELECT MAX(odometro_km) AS km FROM eventos WHERE carro_id = ? AND fecha <= ?", carroId, hoy
  );
  return fila?.km ?? null;
}

export async function guardarCarro(db: SQLiteDatabase, carro: Carro, editar = false, kmInicial: number | null = null) {
  if (!texto(40).safeParse(carro.apodo).success) throw new Error("Escribe un apodo de hasta 40 caracteres.");
  if (!Object.hasOwn(combustibles, carro.combustible)) throw new Error("Elige el combustible del carro.");
  if (carro.transmision !== null && !transmisionesValidas.includes(carro.transmision)) throw new Error("Elige una transmisión de la lista.");
  if (carro.traccion !== null && !Object.hasOwn(tracciones, carro.traccion)) throw new Error("Elige una tracción de la lista.");
  if (!Object.hasOwn(coloresCarro, carro.color)) throw new Error("Elige un color de la lista.");
  if (carro.carroceria !== null && !Object.hasOwn(carrocerias, carro.carroceria)) throw new Error("Elige la forma del carro.");
  if (kmInicial !== null && !entero.safeParse(kmInicial).success) throw new Error("Escribe los km del tablero, solo con números.");
  if (carro.anio !== null && (!Number.isInteger(carro.anio) || carro.anio < 1900 || carro.anio > 2100)) {
    throw new Error("Escribe un año entre 1900 y 2100.");
  }
  archivo.nullable().parse(carro.foto);
  if (carro.fotoEncuadre !== null) validarEncuadre(JSON.parse(carro.fotoEncuadre));
  const { id, apodo, marca, modelo, anio, motor, combustible, foto, color, carroceria } = carro;
  const referencia = combustible === "electrico" ? null : carro.referenciaConsumoId;
  const valores = [apodo.trim(), marca, modelo, anio, motor, combustible, foto, color, carroceria, foto ? carro.fotoEncuadre : null, carro.transmision, carro.traccion, referencia] as const;
  if (editar) {
    const cambio = await db.runAsync(
      "UPDATE carros SET apodo=?, marca=?, modelo=?, anio=?, motor=?, combustible=?, foto=?, color=?, carroceria=?, foto_encuadre=?, transmision=?, traccion=?, referencia_consumo_id=? WHERE id=?", ...valores, id
    );
    if (cambio.changes !== 1) throw new Error("Este carro ya no está en tu garaje.");
    return;
  }
  // El carro y su primera lectura del tablero se guardan juntos: o quedan los dos, o ninguno.
  await db.withTransactionAsync(async () => {
    const ahora = Date.now();
    await db.runAsync(
      "INSERT INTO carros (id, apodo, marca, modelo, anio, motor, combustible, foto, color, carroceria, foto_encuadre, transmision, traccion, referencia_consumo_id, creado_ms) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id, ...valores, ahora
    );
    if (kmInicial !== null) await db.runAsync(
      `INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, creado_ms) VALUES (?,?,'odometro',?,?,?)`,
      `${id}-km-inicial`, id, hoyLocal(), kmInicial, ahora
    );
  });
}

function validarEncuadre(valor: Encuadre) {
  z.object({ escala: z.number().min(1).max(4), x: z.number().min(-1).max(1), y: z.number().min(-1).max(1) }).parse(valor);
}

export async function guardarFotoCarro(db: SQLiteDatabase, id: string, anterior: string | null, foto: string | null, encuadre: Encuadre) {
  archivo.nullable().parse(foto);
  validarEncuadre(encuadre);
  const cambio = await db.runAsync("UPDATE carros SET foto=?, foto_encuadre=? WHERE id=? AND foto IS ?",
    foto, foto ? JSON.stringify(limitarEncuadre(encuadre)) : null, id, anterior);
  if (cambio.changes !== 1) throw new Error("El carro o su foto cambió. Vuelve a abrir la ficha.");
}

export async function guardarEvento(db: SQLiteDatabase, evento: DetalleEvento, editar = false, hoy = hoyLocal()) {
  const { id, carroId, fecha, tipo, odometro, costo, titulo, notas, litros, lleno, recordatorioId, items, fotos } = evento;
  if (!fechaValida.safeParse(fecha).success) throw new Error("Elige una fecha válida.");
  if (fecha > hoy) throw new Error("La fecha no puede ser después de hoy.");
  if (!Object.hasOwn(tiposEvento, tipo)) throw new Error("El tipo de registro no está disponible.");
  if (!entero.nullable().safeParse(odometro).success || (tipo === "odometro" && odometro === null)) {
    throw new Error("Escribe los km que marca el tablero, solo con números.");
  }
  if (!entero.nullable().safeParse(costo).success || (tipo === "combustible" && (costo === null || costo === 0))) {
    throw new Error("Escribe cuánto pagaste, en dólares.");
  }
  if (litros !== null && (tipo !== "combustible" || !Number.isFinite(litros) || litros <= 0)) {
    throw new Error("Escribe una cantidad válida de litros.");
  }
  if ((tipo === "nota" || tipo === "falla") && !titulo?.trim() && !notas?.trim()) {
    throw new Error(tipo === "falla" ? "Escribe qué le pasa al carro." : "Escribe qué quieres anotar.");
  }
  if (tipo === "reparacion" && !titulo?.trim()) throw new Error("Escribe qué se reparó.");
  if (tipo === "mantenimiento" && !items.length) throw new Error("Agrega al menos un trabajo que le hicieron.");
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
  if (!fechaValida.safeParse(fecha).success) throw new Error("Elige una fecha válida.");
  if ((cadaDias !== null && !z.number().int().min(1).max(36_500).safeParse(cadaDias).success)
    || (cadaKm !== null && (!entero.safeParse(cadaKm).success || cadaKm === 0))) {
    throw new Error("Escribe intervalos positivos en días o km.");
  }
  if (cadaKm !== null && !entero.safeParse(desdeKm).success) throw new Error("Escribe cuántos km tenía la última vez.");
  await db.runAsync(
    `INSERT INTO recordatorios (id, carro_id, titulo, cada_dias, cada_km, fecha, desde_km, creado_ms)
     VALUES (?,?,?,?,?,?,?,?)`, id, carroId, titulo.trim(), cadaDias, cadaKm, fecha, desdeKm, Date.now()
  );
}

/** `km`: el que muestra la pantalla (puede ser estimado con viajes). Sin él, la lectura más alta del tablero. */
export async function avisosVisibles(db: SQLiteDatabase, carroId: string, hoy = hoyLocal(), km?: number | null): Promise<AvisoVisible[]> {
  const [avisos, kmActual] = await Promise.all([leerAvisos(db, carroId), km !== undefined ? km : odometroActual(db, carroId, hoy)]);
  const lista = await Promise.all(avisos.map(async (aviso) => {
    const vence = proximoAviso(aviso, await ultimoCumplimiento(db, aviso.id, hoy));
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

/** Nombre de trabajo comparable: sin espacios de más y en minúsculas («  Cambio  de ACEITE » = «cambio de aceite»). */
export const claveTrabajo = (descripcion: string) => descripcion.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");

export type PrecioAnterior = { costo: number; fecha: string; total: number | null };

/** Último costo anotado de cada trabajo o pieza en este carro, por `claveTrabajo`. Excluye el evento que se está editando. */
export async function preciosAnteriores(db: SQLiteDatabase, carroId: string, excluirEventoId: string | null = null) {
  const filas = await db.getAllAsync<{ descripcion: string; costo: number; fecha: string; total: number | null }>(
    `SELECT i.descripcion, i.costo_centavos AS costo, e.fecha, COALESCE(e.costo_centavos, (SELECT SUM(x.costo_centavos) FROM items x WHERE x.evento_id = e.id)) AS total FROM items i JOIN eventos e ON e.id = i.evento_id
     WHERE e.carro_id = ? AND i.costo_centavos IS NOT NULL AND e.id IS NOT ?
     ORDER BY e.fecha DESC, e.creado_ms DESC, i.rowid DESC`, carroId, excluirEventoId
  );
  const precios = new Map<string, PrecioAnterior>();
  for (const { descripcion, costo, fecha, total } of filas) {
    const clave = claveTrabajo(descripcion);
    if (clave && !precios.has(clave)) precios.set(clave, { costo, fecha, total });
  }
  return precios;
}
