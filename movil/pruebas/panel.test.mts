import assert from "node:assert/strict";
import test from "node:test";
import { consumoDelCarro, gastoDelMes, grupoFecha, kmActual, proximoVencimiento } from "../src/datos/panel.ts";
import type { Aviso, Evento } from "../src/datos/bitacora.ts";
const hoy = "2026-11-15";
const evento = (id: string, campos: Partial<Evento> = {}): Evento => ({ id, carroId: "ficticio", tipo: "odometro", fecha: hoy, odometro: null, costo: null, titulo: null, notas: null, litros: null, lleno: null, recordatorioId: null, ...campos });
const aviso: Aviso = { id: "aceite", carroId: "ficticio", titulo: "Servicio ficticio", cadaDias: 30, cadaKm: 5000, fecha: "2026-11-01", desdeKm: 10000 };

test("panel vacío, lectura real, cero conocido, mes local y gastos parciales sin duplicar trabajos", () => {
  assert.equal(kmActual([], hoy), null);
  assert.equal(kmActual([evento("cero", { odometro: 0 })], hoy), 0);
  const eventos = [evento("1", { odometro: 12000 }), evento("2", { odometro: 11500 }),
    evento("futuro", { fecha: "2026-12-01", odometro: 99999, costo: 99999 }),
    evento("anterior", { fecha: "2026-10-31", costo: 1000 }),
    evento("servicio", { tipo: "mantenimiento", costo: 5700 }), evento("carga", { tipo: "combustible", costo: 2000 }),
    evento("sin costo", { tipo: "reparacion" })];
  assert.equal(kmActual(eventos, hoy), 12000);
  assert.equal(gastoDelMes(eventos, hoy).centavos, 7700);
  assert.equal(gastoDelMes(eventos, hoy).parcial, true);
  assert.equal(gastoDelMes([], hoy).centavos, null);
  assert.equal(gastoDelMes([evento("gratis", { costo: 0 })], hoy).centavos, 0);
  assert.equal(grupoFecha("2026-11-09", hoy), "Esta semana");
  assert.equal(grupoFecha("2026-11-08", hoy), "Noviembre");
  assert.equal(grupoFecha("2025-11-08", hoy), "Noviembre 2025");
});

test("vencimientos por km, fecha, ambos, cumplidos y sin lectura; progreso acotado", () => {
  assert.equal(proximoVencimiento([], [], hoy), null);
  const proximo = proximoVencimiento([aviso], [evento("km", { odometro: 12500 })], hoy)!;
  assert.equal(proximo.faltanKm, 2500);
  assert.equal(proximo.faltanDias, 16);
  assert.equal(proximo.progreso, 0.5);
  assert.equal(proximo.vencido, false);
  const soloKm = { ...aviso, cadaDias: null };
  assert.equal(proximoVencimiento([soloKm], [], hoy)?.progreso, null);
  assert.equal(proximoVencimiento([soloKm], [evento("km", { odometro: 18000 })], hoy)?.progreso, 1);
  const cumplido = evento("cumplido", { tipo: "mantenimiento", recordatorioId: "aceite", odometro: 15000 });
  assert.equal(proximoVencimiento([soloKm], [cumplido], hoy)?.vence.km, 20000);
  const unico = { ...aviso, cadaDias: null, cadaKm: null, fecha: "2026-11-14" };
  assert.equal(proximoVencimiento([unico], [], hoy)?.vencido, true);
  assert.equal(proximoVencimiento([unico], [cumplido], hoy), null);
  assert.equal(proximoVencimiento([{ ...unico, id: "vencido" }, aviso], [], hoy)?.aviso.id, "vencido");
});

test("consumo de lleno a lleno suma parciales y nunca inventa litros faltantes", () => {
  const carga = (id: string, fecha: string, odometro: number, litros: number | null, lleno: number | null) => evento(id, { tipo: "combustible", fecha, odometro, litros, lleno });
  const a = carga("a", "2026-11-01", 10000, 40, 1);
  const b = carga("b", "2026-11-05", 10200, 20, 0);
  const c = carga("c", "2026-11-10", 10500, 30, 1);
  assert.equal(consumoDelCarro([c, b, a], null, hoy)?.valor, 10);
  assert.equal(consumoDelCarro([c, b, a], null, hoy)?.etiqueta, "medido");
  assert.equal(consumoDelCarro([c, { ...b, litros: null }, a], null, hoy), null);
  assert.equal(consumoDelCarro([a], 12, hoy)?.etiqueta, "estimado");
  assert.equal(consumoDelCarro([a], null, hoy), null);
  assert.equal(consumoDelCarro([{ ...c, odometro: 9000 }, a], null, hoy), null);
});
