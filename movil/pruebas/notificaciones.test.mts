import assert from "node:assert/strict";
import test from "node:test";
import type { Aviso, Evento } from "../src/datos/bitacora.ts";
import { frasesProhibidas, notificacionesDelCarro, planDeAvisos } from "../src/datos/notificaciones.ts";
import { proximoVencimiento, vencimientos } from "../src/datos/panel.ts";

const hoy = "2026-11-15";
const carro = { id: "ficticio", apodo: "Mi carro" };
const evento = (id: string, campos: Partial<Evento> = {}): Evento => ({ id, carroId: "ficticio", tipo: "odometro", fecha: hoy, odometro: null, costo: null, titulo: null, notas: null, litros: null, lleno: null, recordatorioId: null, ...campos });
const aceite: Aviso = { id: "aceite", carroId: "ficticio", titulo: "Cambio de aceite", cadaDias: null, cadaKm: 5000, fecha: "2026-11-01", desdeKm: 10000 };
const placa: Aviso = { id: "placa", carroId: "ficticio", titulo: "Renovar la placa", cadaDias: null, cadaKm: null, fecha: "2026-12-20", desdeKm: null };
const llantas: Aviso = { id: "llantas", carroId: "ficticio", titulo: "Revisar el aire de las llantas", cadaDias: 30, cadaKm: null, fecha: "2026-10-01", desdeKm: null };
const real = (km: number | null) => ({ km, estimado: false });

test("por km: avisa a 500 km o menos de la meta y dice si el km es estimado", () => {
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], hoy, real(14700)), [{
    id: "aceite:km15000", carroId: "ficticio", avisoId: "aceite", dia: hoy,
    titulo: "Cambio de aceite · Mi carro", cuerpo: "Faltan 300 km para los 15,000 km." }]);
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], hoy, real(14000)), []);
  assert.equal(notificacionesDelCarro(carro, [aceite], [], hoy, { km: 15200, estimado: true })[0].cuerpo,
    "Llegó a su meta de 15,000 km. Estimado con tus viajes.");
});

test("sin hecho no hay aviso: sin km, o recordatorio único ya cumplido", () => {
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], hoy, real(null)), []);
  const cumplido = evento("pago", { tipo: "mantenimiento", recordatorioId: "placa", fecha: "2026-11-10" });
  assert.deepEqual(notificacionesDelCarro(carro, [placa], [cumplido], hoy, real(null)), []);
});

test("por fecha: el día del vencimiento, o hoy si ya venció", () => {
  const [unico] = notificacionesDelCarro(carro, [placa], [], hoy, real(null));
  assert.equal(unico.dia, "2026-12-20");
  assert.equal(unico.cuerpo, "Vence el 20 dic 2026.");
  const [vencido] = notificacionesDelCarro(carro, [llantas], [], hoy, real(null));
  assert.equal(vencido.dia, hoy);
  assert.equal(vencido.cuerpo, "Venció el 31 oct 2026.");
});

test("cada aviso declara su origen, nombra el carro y no usa frases prohibidas", () => {
  const avisos = [aceite, placa, llantas];
  const todas = notificacionesDelCarro(carro, avisos, [], hoy, real(14800));
  assert.deepEqual(todas.map((n) => n.id), ["aceite:km15000", "llantas:2026-10-31", "placa:2026-12-20"]);
  for (const n of todas) {
    assert.ok(avisos.some((a) => a.id === n.avisoId));
    assert.ok(n.titulo.endsWith(" · Mi carro"));
    const texto = `${n.titulo} ${n.cuerpo}`.toLowerCase();
    for (const frase of frasesProhibidas) assert.ok(!texto.includes(frase), `«${frase}» en «${texto}»`);
  }
});

test("proximoVencimiento es el primero de vencimientos", () => {
  const avisos = [aceite, placa, llantas];
  assert.equal(proximoVencimiento(avisos, [], hoy, 14800)?.aviso.id, vencimientos(avisos, [], hoy, 14800)[0].aviso.id);
  assert.equal(proximoVencimiento([], [], hoy), null);
});

test("plan: id igual todos los días, una sola vez por hecho y nunca en una hora pasada", () => {
  const ayer = "2026-11-14";
  const deHoy = notificacionesDelCarro(carro, [aceite], [], hoy, real(14700));
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], ayer, real(14700)).map((n) => n.id), deHoy.map((n) => n.id));
  const temprano = new Date(2026, 10, 15, 7, 30);
  const [aTiempo] = planDeAvisos(deHoy, new Set(), temprano);
  assert.equal(aTiempo.cuando.getTime(), new Date(2026, 10, 15, 9).getTime());
  const tarde = new Date(2026, 10, 15, 15, 0);
  const [manana] = planDeAvisos(deHoy, new Set(), tarde);
  assert.equal(manana.cuando.getTime(), new Date(2026, 10, 16, 9).getTime());
  assert.deepEqual(planDeAvisos(deHoy, new Set(["aceite:km15000"]), temprano), []);
  const [futuro] = planDeAvisos(notificacionesDelCarro(carro, [placa], [], hoy, real(null)), new Set(), tarde);
  assert.equal(futuro.cuando.getTime(), new Date(2026, 11, 20, 9).getTime());
});
