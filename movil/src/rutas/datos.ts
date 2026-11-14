import type { SQLiteDatabase } from "expo-sqlite";
import { z } from "zod";

export const esquemaViaje = z.object({
  id: z.uuid(),
  nombre: z.string().trim().min(1).max(65),
  inicioMs: z.number().int().positive().max(8_640_000_000_000_000),
  segundos: z.number().int().nonnegative().nullable(),
  metros: z.number().nonnegative().nullable(),
  maximaKmh: z.number().nonnegative().nullable(),
  origen: z.enum(["gps", "manual"]),
  parcial: z.boolean(),
  kmLitro: z.number().min(0.1).max(1000).nullable(),
  precioLitro: z.number().min(0.01).max(1000).nullable(),
});

export type Viaje = z.infer<typeof esquemaViaje>;

export async function iniciarDatos(db: SQLiteDatabase) {
  const info = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  if (!info || info.user_version > 1) throw new Error("Versión de historial incompatible");
  if (info.user_version === 1) return;
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS viajes (
        id TEXT PRIMARY KEY NOT NULL,
        inicio_ms INTEGER NOT NULL,
        resumen TEXT NOT NULL
      );
      PRAGMA user_version = 1;
    `);
  });
}

export async function leerViajes(db: SQLiteDatabase) {
  const filas = await db.getAllAsync<{ resumen: string }>(
    "SELECT resumen FROM viajes ORDER BY inicio_ms DESC, rowid DESC"
  );
  return filas.map((fila) => esquemaViaje.parse(JSON.parse(fila.resumen)));
}

export async function leerViaje(db: SQLiteDatabase, id: string) {
  const fila = await db.getFirstAsync<{ resumen: string }>("SELECT resumen FROM viajes WHERE id = ?", id);
  return fila ? esquemaViaje.parse(JSON.parse(fila.resumen)) : null;
}

export async function guardarViaje(db: SQLiteDatabase, viaje: Viaje) {
  const datos = esquemaViaje.parse(viaje);
  await db.runAsync(
    `INSERT INTO viajes (id, inicio_ms, resumen) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET resumen = excluded.resumen`,
    datos.id, datos.inicioMs, JSON.stringify(datos)
  );
}
