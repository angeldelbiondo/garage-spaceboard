import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import type { SQLiteDatabase } from "expo-sqlite";
import { acumular, estimarCombustible, sinMedicion, velocidad, type Punto } from "../src/rutas/medicion.ts";
import { guardarViaje, iniciarDatos, leerViaje, leerViajes, type Viaje } from "../src/rutas/datos.ts";

const inicio = Date.UTC(2026, 10, 14, 15);
const punto = (hora: number, longitud: number, otros: Partial<Punto> = {}): Punto =>
  ({ latitud: 0, longitud, precision: 5, velocidadMs: 15, hora, ...otros });

test("el costo conserva la distancia, el rendimiento y el precio como entradas independientes", () => {
  assert.deepEqual(estimarCombustible(24_000, 12, 1.1), { litros: 2, centavos: 220 });
  assert.deepEqual(estimarCombustible(24_000, 12, null), { litros: 2, centavos: null });
  assert.equal(estimarCombustible(null, 12, 1.1), null);
  assert.equal(estimarCombustible(24_000, 0, 1.1), null);
  assert.equal(velocidad(punto(inicio, 0, { velocidadMs: null })), null);
  assert.equal(velocidad(punto(inicio, 0)), 54);
});

test("la medición descarta ruido, lecturas antiguas e imprecisas y no une una interrupción", () => {
  const primero = acumular(sinMedicion, punto(inicio, 0), inicio, inicio);
  assert.equal(primero.metros, null);
  const quieto = acumular(primero, punto(inicio + 1000, 0.00001), inicio, inicio + 1000);
  assert.equal(quieto.metros, 0);
  const enMarcha = acumular(quieto, punto(inicio + 5000, 0.001), inicio, inicio + 5000);
  assert.ok(enMarcha.metros !== null && enMarcha.metros > 110 && enMarcha.metros < 113);
  assert.equal(acumular(enMarcha, punto(inicio + 6000, 0.002, { precision: 150 }), inicio, inicio + 6000), enMarcha);
  assert.equal(acumular(enMarcha, punto(inicio + 6000, 0.002), inicio, inicio + 30000), enMarcha);
  const salto = acumular(enMarcha, punto(inicio + 6000, 0.1), inicio, inicio + 6000);
  assert.equal(salto.parcial, true);
  assert.equal(salto.metros, enMarcha.metros);
  const despues = acumular(enMarcha, punto(inicio + 40000, 0.005), inicio, inicio + 40000);
  assert.equal(despues.parcial, true);
  assert.equal(despues.metros, enMarcha.metros);
});

test("SQLite conserva un solo viaje al editar y rechaza datos inválidos", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    const db = {
      getFirstAsync: async (sql: string, ...params: string[]) => sqlite.prepare(sql).get(...params) ?? null,
      getAllAsync: async (sql: string) => sqlite.prepare(sql).all(),
      execAsync: async (sql: string) => sqlite.exec(sql),
      runAsync: async (sql: string, ...params: (string | number)[]) => sqlite.prepare(sql).run(...params),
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
    const viaje: Viaje = {
      id: "d9704334-9c58-4e59-a35a-713dcabb85d9", nombre: "El Valle", inicioMs: inicio,
      segundos: 1861, metros: 24_000, maximaKmh: null, origen: "manual",
      parcial: false, kmLitro: 12, precioLitro: 1.1,
    };
    await iniciarDatos(db);
    await guardarViaje(db, viaje);
    await iniciarDatos(db);
    assert.deepEqual(await leerViaje(db, viaje.id), viaje);
    const editado = { ...viaje, nombre: "El Valle y de vuelta", precioLitro: 1.25 };
    await guardarViaje(db, editado);
    await assert.rejects(guardarViaje(db, { ...editado, kmLitro: 0 }));
    assert.deepEqual(await leerViajes(db), [editado]);
  } finally {
    sqlite.close();
  }
});
