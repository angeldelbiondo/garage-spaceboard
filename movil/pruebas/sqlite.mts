import { DatabaseSync } from "node:sqlite";
import type { SQLiteDatabase } from "expo-sqlite";

type Valor = string | number | null;

/** Adapta node:sqlite a la parte de expo-sqlite que usa la app, para probar sin teléfono. */
export function abrirMemoria() {
  const sqlite = new DatabaseSync(":memory:");
  const db = {
    getFirstAsync: async (sql: string, ...params: Valor[]) => sqlite.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, ...params: Valor[]) => sqlite.prepare(sql).all(...params),
    execAsync: async (sql: string) => sqlite.exec(sql),
    runAsync: async (sql: string, ...params: Valor[]) => sqlite.prepare(sql).run(...params),
    withTransactionAsync: async (accion: () => Promise<void>) => {
      sqlite.exec("BEGIN");
      try {
        await accion();
        sqlite.exec("COMMIT");
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as SQLiteDatabase;
  return { db, sqlite };
}
