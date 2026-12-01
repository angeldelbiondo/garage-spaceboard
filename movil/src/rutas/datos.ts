import type { SQLiteDatabase } from "expo-sqlite";
import { z } from "zod";

const fuenteConsumo = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("medido"), desde: z.iso.date(), hasta: z.iso.date() }).refine(f => f.desde <= f.hasta),
  z.object({ tipo: z.literal("referencia"), anio: z.number().int().min(1900).max(2100), version: z.string().min(1), mercado: z.string().min(1),
    ciclo: z.string().min(1), fuente: z.string().min(1), url: z.url({ protocol: /^https$/ }) }),
]);

const contextoViaje = z.object({
  carroId: z.string().min(1),
  apodo: z.string().min(1).max(40),
  combustible: z.enum(["gasolina", "diesel", "hibrido", "electrico"]),
  consumo: fuenteConsumo.nullable(),
  carga: z.object({ id: z.string().min(1), fecha: z.iso.date() }).nullable(),
});

export const esquemaViaje = z.object({
  id: z.uuid(),
  nombre: z.string().trim().min(1).max(65),
  inicioMs: z.number().int().positive().max(8_640_000_000_000_000),
  fechaLocal: z.iso.date().optional(),
  corteConsumo: z.enum(["inicio", "dia-anterior", "registro-manual"]).optional(),
  segundos: z.number().int().nonnegative().nullable(),
  metros: z.number().nonnegative().nullable(),
  maximaKmh: z.number().nonnegative().nullable(),
  origen: z.enum(["gps", "manual"]),
  parcial: z.boolean(),
  kmLitro: z.number().min(0.1).max(1000).nullable(),
  precioLitro: z.number().min(0.01).max(1000).nullable(),
  contexto: contextoViaje.nullable().optional(),
}).refine(v => (v.fechaLocal === undefined) === (v.corteConsumo === undefined)
  && (v.corteConsumo === undefined || v.corteConsumo === "inicio" || v.origen === "manual"))
  .refine(v => {
    const limite = v.fechaLocal;
    if (!limite || !v.contexto) return true;
    const consumo = v.contexto.consumo;
    const fechas = [v.contexto.carga?.fecha, consumo?.tipo === "medido" ? consumo.hasta : undefined];
    return fechas.every(fecha => !fecha || (v.corteConsumo === "dia-anterior" ? fecha < limite : fecha <= limite));
  })
  .refine(v => v.contexto === undefined || (v.contexto === null
  ? v.kmLitro === null && v.precioLitro === null
  : (v.kmLitro === null) === (v.contexto.consumo === null)
    && (v.precioLitro === null) === (v.contexto.carga === null)
    && (v.contexto.combustible !== "electrico" || (v.kmLitro === null && v.precioLitro === null))));

export type Viaje = z.infer<typeof esquemaViaje>;

export async function leerViajes(db: SQLiteDatabase) {
  const filas = await db.getAllAsync<{ resumen: string }>(
    "SELECT resumen FROM viajes ORDER BY inicio_ms DESC, rowid DESC"
  );
  return filas.map((fila) => esquemaViaje.parse(JSON.parse(fila.resumen)));
}

export async function leerViajesDelCarro(db: SQLiteDatabase, carroId: string) {
  const filas = await db.getAllAsync<{ resumen: string }>(
    "SELECT resumen FROM viajes WHERE carro_id = ? ORDER BY inicio_ms DESC, rowid DESC", carroId
  );
  return filas.map((fila) => esquemaViaje.parse(JSON.parse(fila.resumen)));
}

export async function leerViaje(db: SQLiteDatabase, id: string) {
  const fila = await db.getFirstAsync<{ resumen: string }>("SELECT resumen FROM viajes WHERE id = ?", id);
  return fila ? esquemaViaje.parse(JSON.parse(fila.resumen)) : null;
}

export async function guardarViaje(db: SQLiteDatabase, viaje: Viaje) {
  const datos = esquemaViaje.parse(viaje);
  const resultado = await db.runAsync(
    `INSERT INTO viajes (id, inicio_ms, resumen, carro_id) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET resumen = excluded.resumen
     WHERE viajes.inicio_ms = excluded.inicio_ms
       AND (? OR viajes.carro_id IS excluded.carro_id)`,
    datos.id, datos.inicioMs, JSON.stringify(datos), datos.contexto?.carroId ?? null, datos.contexto === undefined ? 1 : 0
  );
  if (!resultado.changes) throw new Error("El viaje ya está asociado a otros datos.");
}
