import assert from "node:assert/strict";
import test from "node:test";
import type { Aviso, Evento } from "../src/datos/bitacora.ts";
import {
  ejecutarSincronizacion, entregaDe, frasesProhibidas, migrarEnviados, notificacionesDelCarro, planDeAvisos, sincronizar,
  type Notificacion, type OperacionesAvisos, type Programado,
} from "../src/datos/notificaciones.ts";
import { proximoVencimiento, vencimientos } from "../src/datos/panel.ts";
import { enSerie } from "../src/datos/serie.ts";

const hoy = "2026-11-15";
const ahora = new Date(2026, 10, 15, 8, 0);
const carro = { id: "ficticio", apodo: "Mi carro" };
const nada = new Set<string>();
const evento = (id: string, campos: Partial<Evento> = {}): Evento => ({ id, carroId: "ficticio", tipo: "odometro", fecha: hoy, odometro: null, costo: null, titulo: null, notas: null, litros: null, lleno: null, recordatorioId: null, ...campos });
const aceite: Aviso = { id: "aceite", carroId: "ficticio", titulo: "Cambio de aceite", cadaDias: null, cadaKm: 5000, fecha: "2026-11-01", desdeKm: 10000 };
const placa: Aviso = { id: "placa", carroId: "ficticio", titulo: "Renovar la placa", cadaDias: null, cadaKm: null, fecha: "2026-12-20", desdeKm: null };
const llantas: Aviso = { id: "llantas", carroId: "ficticio", titulo: "Revisar el aire de las llantas", cadaDias: 30, cadaKm: null, fecha: "2026-10-01", desdeKm: null };
const marchamo: Aviso = { id: "marchamo", carroId: "ficticio", titulo: "Pagar el marchamo", cadaDias: null, cadaKm: null, fecha: hoy, desdeKm: null };
const real = (km: number | null) => ({ km, estimado: false });

test("por km: avisa a 500 km o menos de la meta y dice si el km es estimado", () => {
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], ahora, real(14700)), [{
    id: "aceite:km15000", carroId: "ficticio", avisoId: "aceite", dia: hoy,
    titulo: "Cambio de aceite · Mi carro", cuerpo: "Faltan 300 km para los 15,000 km." }]);
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], ahora, real(14000)), []);
  assert.equal(notificacionesDelCarro(carro, [aceite], [], ahora, { km: 15200, estimado: true })[0].cuerpo,
    "Llegó a su meta de 15,000 km. Estimado con tus viajes.");
});

test("sin hecho no hay aviso: sin km, o recordatorio único ya cumplido", () => {
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], ahora, real(null)), []);
  const cumplido = evento("pago", { tipo: "mantenimiento", recordatorioId: "placa", fecha: "2026-11-10" });
  assert.deepEqual(notificacionesDelCarro(carro, [placa], [cumplido], ahora, real(null)), []);
});

test("por fecha: el día del vencimiento, o hoy si ya venció", () => {
  const [unico] = notificacionesDelCarro(carro, [placa], [], ahora, real(null));
  assert.equal(unico.dia, "2026-12-20");
  assert.equal(unico.cuerpo, "Vence el 20 dic 2026.");
  const [vencido] = notificacionesDelCarro(carro, [llantas], [], ahora, real(null));
  assert.equal(vencido.dia, hoy);
  assert.equal(vencido.cuerpo, "Venció el 31 oct 2026.");
});

test("cada aviso declara su origen, nombra el carro y no usa frases prohibidas", () => {
  const avisos = [aceite, placa, llantas];
  const todas = notificacionesDelCarro(carro, avisos, [], ahora, real(14800));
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
  const ayer = new Date(2026, 10, 14, 8, 0);
  const deHoy = notificacionesDelCarro(carro, [aceite], [], ahora, real(14700));
  assert.deepEqual(notificacionesDelCarro(carro, [aceite], [], ayer, real(14700)).map((n) => n.id), deHoy.map((n) => n.id));
  const temprano = new Date(2026, 10, 15, 7, 30);
  const [aTiempo] = planDeAvisos(deHoy, nada, temprano);
  assert.equal(aTiempo.cuando.getTime(), new Date(2026, 10, 15, 9).getTime());
  const tarde = new Date(2026, 10, 15, 15, 0);
  const [pronto] = planDeAvisos(deHoy, nada, tarde);
  assert.equal(pronto.cuando.getTime(), tarde.getTime() + 60_000);
  assert.deepEqual(planDeAvisos(deHoy, new Set(["aceite:km15000"]), temprano), []);
  const [futuro] = planDeAvisos(notificacionesDelCarro(carro, [placa], [], tarde, real(null)), nada, tarde);
  assert.equal(futuro.cuando.getTime(), new Date(2026, 11, 20, 9).getTime());
});

test("H01: un aviso que sale del registro al desaparecer el hecho vuelve a programarse si el hecho regresa", () => {
  const deseados = notificacionesDelCarro(carro, [placa], [], ahora, real(null));
  const primera = sincronizar(new Map(), deseados, ahora, nada);
  assert.deepEqual(primera.programar.map((p) => p.id), ["placa:2026-12-20"]);
  const sinHecho = sincronizar(primera.programadosNuevos, [], ahora, nada);
  assert.deepEqual(sinHecho.cancelar, ["placa:2026-12-20"]);
  assert.equal(sinHecho.programadosNuevos.size, 0);
  const vuelve = sincronizar(sinHecho.programadosNuevos, deseados, ahora, nada);
  assert.deepEqual(vuelve.programar.map((p) => p.id), ["placa:2026-12-20"]);
});

test("H01 regresión: programar, entregar, quitar el hecho y volver a ponerlo no reprograma", () => {
  const programado = sincronizar(new Map(), notificacionesDelCarro(carro, [placa], [], ahora, real(null)), ahora, nada).programadosNuevos;
  const entrega = new Date(2026, 11, 20, 10, 0);
  const sigue = sincronizar(programado, notificacionesDelCarro(carro, [placa], [], entrega, real(null)), entrega, nada);
  assert.deepEqual(sigue.programar, []);
  const sinHecho = sincronizar(programado, [], entrega, nada);
  assert.deepEqual(sinHecho.cancelar, []);
  assert.ok(sinHecho.programadosNuevos.has("placa:2026-12-20"));
  const vuelve = sincronizar(sinHecho.programadosNuevos, notificacionesDelCarro(carro, [placa], [], entrega, real(null)), entrega, nada);
  assert.deepEqual(vuelve.programar, []);
});

test("H01 poda: un entregado sin hecho se conserva 30 días y luego sale del registro", () => {
  const registro = new Map([["placa:2026-12-20", { cuerpo: "Vence el 20 dic 2026.", cuando: new Date(2026, 11, 20, 9).getTime() }]]);
  assert.ok(sincronizar(registro, [], new Date(2026, 11, 30, 10), nada).programadosNuevos.has("placa:2026-12-20"));
  assert.equal(sincronizar(registro, [], new Date(2027, 0, 21, 10), nada).programadosNuevos.size, 0);
});

test("H02: si el texto cambia antes de sonar, se cancela y se reprograma con el texto nuevo", () => {
  const primera = sincronizar(new Map(), notificacionesDelCarro(carro, [aceite], [], ahora, real(14700)), ahora, nada);
  assert.equal(primera.programar[0].cuerpo, "Faltan 300 km para los 15,000 km.");
  const ocho30 = new Date(2026, 10, 15, 8, 30);
  const cambio = sincronizar(primera.programadosNuevos, notificacionesDelCarro(carro, [aceite], [], ocho30, real(15050)), ocho30, new Set(["aceite:km15000"]));
  assert.deepEqual(cambio.cancelar, ["aceite:km15000"]);
  assert.deepEqual(cambio.programar.map((p) => [p.id, p.cuerpo, p.cuando.getTime()]),
    [["aceite:km15000", "Llegó a su meta de 15,000 km.", new Date(2026, 10, 15, 9).getTime()]]);
});

test("regla 3: un aviso ya entregado no se repite, ni aunque cambie el texto", () => {
  const diez = new Date(2026, 10, 15, 10, 0);
  const entregado = new Map([["aceite:km15000", { cuerpo: "Faltan 300 km para los 15,000 km.", cuando: new Date(2026, 10, 15, 9).getTime() }]]);
  assert.deepEqual(sincronizar(entregado, notificacionesDelCarro(carro, [aceite], [], diez, real(14700)), diez, nada).programar, []);
  assert.deepEqual(sincronizar(entregado, notificacionesDelCarro(carro, [aceite], [], diez, real(15050)), diez, nada).programar, []);
});

test("registrado no pendiente con hora futura (reinstalación, límite del SO) se reprograma; si sigue pendiente, no", () => {
  const deseados = notificacionesDelCarro(carro, [placa], [], ahora, real(null));
  const registro = new Map([["placa:2026-12-20", { cuerpo: "Vence el 20 dic 2026.", cuando: new Date(2026, 11, 20, 9).getTime() }]]);
  assert.deepEqual(sincronizar(registro, deseados, ahora, nada).programar.map((p) => p.id), ["placa:2026-12-20"]);
  assert.deepEqual(sincronizar(registro, deseados, ahora, new Set(["placa:2026-12-20"])).programar, []);
});

test("migración: los ids del formato viejo ya entregados no se repiten, ni si el hecho vuelve", () => {
  const diez = new Date(2026, 10, 15, 10, 0);
  const plan = sincronizar(migrarEnviados(["aceite:km15000", "placa:2026-12-20"], diez), notificacionesDelCarro(carro, [aceite], [], diez, real(14700)), diez, nada);
  assert.deepEqual(plan.programar, []);
  assert.deepEqual(plan.cancelar, []);
  assert.deepEqual([...plan.programadosNuevos.keys()].sort(), ["aceite:km15000", "placa:2026-12-20"]);
});

test("migración: un id del formato viejo que sigue pendiente (texto desconocido) se cancela y se reprograma con el texto actual", () => {
  const plan = sincronizar(migrarEnviados(["aceite:km15000"], ahora), notificacionesDelCarro(carro, [aceite], [], ahora, real(14700)), ahora, new Set(["aceite:km15000"]));
  assert.deepEqual(plan.cancelar, ["aceite:km15000"]);
  assert.deepEqual(plan.programar.map((p) => [p.id, p.cuerpo, p.cuando.getTime()]),
    [["aceite:km15000", "Faltan 300 km para los 15,000 km.", new Date(2026, 10, 15, 9).getTime()]]);
});

test("H15: un hecho de hoy con las 9:00 ya pasadas sale en un minuto, con su texto de hoy", () => {
  const las20 = new Date(2026, 10, 15, 20, 0);
  const deseados = notificacionesDelCarro(carro, [marchamo], [], las20, real(null));
  assert.equal(deseados[0].cuerpo, "Vence el 15 nov 2026.");
  const [plan] = sincronizar(new Map(), deseados, las20, nada).programar;
  assert.equal(plan.cuando.getTime(), las20.getTime() + 60_000);
});

test("horario silencioso: un hecho de hoy a las 10:00 sale en un minuto, con el texto de hoy", () => {
  const las10 = new Date(2026, 10, 15, 10, 0);
  const [n] = notificacionesDelCarro(carro, [marchamo], [], las10, real(null));
  assert.equal(n.cuerpo, "Vence el 15 nov 2026.");
  assert.equal(sincronizar(new Map(), [n], las10, nada).programar[0].cuando.getTime(), las10.getTime() + 60_000);
});

test("horario silencioso: a las 22:00 sale a las 9:00 del día siguiente, con el texto de ese día", () => {
  const las22 = new Date(2026, 10, 15, 22, 0);
  const [n] = notificacionesDelCarro(carro, [marchamo], [], las22, real(null));
  assert.equal(n.dia, "2026-11-16");
  assert.equal(n.cuerpo, "Venció el 15 nov 2026.");
  assert.equal(sincronizar(new Map(), [n], las22, nada).programar[0].cuando.getTime(), new Date(2026, 10, 16, 9).getTime());
});

test("horario silencioso: a las 23:59:30 sale a las 9:00 del día siguiente, con el texto de ese día", () => {
  const casiMedianoche = new Date(2026, 10, 15, 23, 59, 30);
  const [n] = notificacionesDelCarro(carro, [marchamo], [], casiMedianoche, real(null));
  assert.equal(n.dia, "2026-11-16");
  assert.equal(n.cuerpo, "Venció el 15 nov 2026.");
  assert.equal(sincronizar(new Map(), [n], casiMedianoche, nada).programar[0].cuando.getTime(), new Date(2026, 10, 16, 9).getTime());
});

test("R3 horario: la ventana efectiva es 09:00–21:00; 06:59:30 sale a las 9:00 de hoy", () => {
  assert.deepEqual(entregaDe(hoy, new Date(2026, 10, 15, 6, 59, 30)), { dia: hoy, cuando: new Date(2026, 10, 15, 9) });
});

test("R3 horario: 20:58:30 sale en un minuto; 20:59:30 ya es de mañana a las 9:00", () => {
  assert.deepEqual(entregaDe(hoy, new Date(2026, 10, 15, 20, 58, 30)), { dia: hoy, cuando: new Date(2026, 10, 15, 20, 59, 30) });
  assert.deepEqual(entregaDe(hoy, new Date(2026, 10, 15, 20, 59, 30)), { dia: "2026-11-16", cuando: new Date(2026, 10, 16, 9) });
});

test("R3 horario: 21:00:30 sale a las 9:00 de mañana", () => {
  assert.deepEqual(entregaDe(hoy, new Date(2026, 10, 15, 21, 0, 30)), { dia: "2026-11-16", cuando: new Date(2026, 10, 16, 9) });
});

test("R4 borde 09:00:30: el hecho de hoy ya pasó la hora de envío y sale en un minuto, dentro de la ventana", () => {
  assert.deepEqual(entregaDe(hoy, new Date(2026, 10, 15, 9, 0, 30)), { dia: hoy, cuando: new Date(2026, 10, 15, 9, 1, 30) });
});

test("R4 borde 21:00:00 exacto: ya está fuera de la ventana y sale a las 9:00 de mañana", () => {
  assert.deepEqual(entregaDe(hoy, new Date(2026, 10, 15, 21, 0, 0)), { dia: "2026-11-16", cuando: new Date(2026, 10, 16, 9) });
});

const deseado = (id: string): Notificacion => ({ id, carroId: "ficticio", avisoId: id, dia: hoy, titulo: `${id} · Mi carro`, cuerpo: `Texto de ${id}` });

/** Teléfono y registro en memoria. `fallaEn` y `fallaCancelarEn` simulan un error de expo para ese id. */
function telefonoFalso() {
  const tel = {
    pendientes: new Set<string>(),
    programados: [] as string[],
    cancelados: [] as string[],
    intentosCancelar: [] as string[],
    registro: new Map<string, Programado>(),
    fallaEn: null as string | null,
    fallaCancelarEn: null as string | null,
  };
  const ops: OperacionesAvisos = {
    pendientes: async () => new Set(tel.pendientes),
    cancelar: async (id) => {
      tel.intentosCancelar.push(id);
      if (id === tel.fallaCancelarEn) throw new Error("no se pudo cancelar");
      tel.pendientes.delete(id);
      tel.cancelados.push(id);
    },
    programar: async (aviso) => {
      if (aviso.id === tel.fallaEn) throw new Error("sin espacio");
      tel.programados.push(aviso.id);
      tel.pendientes.add(aviso.id);
    },
    leerRegistro: async () => new Map(tel.registro),
    guardarRegistro: async (registro) => {
      tel.registro = new Map(registro);
    },
  };
  return { tel, ops };
}

test("R3 sincronización: si programar falla en el tercer aviso, los dos primeros quedan registrados y no se reprograman", async () => {
  const { tel, ops } = telefonoFalso();
  const deseados = [deseado("uno"), deseado("dos"), deseado("tres")];
  tel.fallaEn = "tres";
  await assert.rejects(ejecutarSincronizacion(ops, deseados, ahora), /sin espacio/);
  assert.deepEqual(tel.programados, ["uno", "dos"]);
  assert.deepEqual([...tel.registro.keys()], ["uno", "dos"]);
  tel.fallaEn = null;
  await ejecutarSincronizacion(ops, deseados, ahora);
  assert.deepEqual(tel.programados, ["uno", "dos", "tres"], "uno y dos no se reprograman");
  assert.deepEqual([...tel.registro.keys()], ["uno", "dos", "tres"]);
});

test("R3 sincronización: un error al cancelar un id no detiene los demás; ese id queda pendiente y se cancela la vez siguiente", async () => {
  const { tel, ops } = telefonoFalso();
  for (const id of ["a", "b", "c"]) tel.pendientes.add(id);
  tel.fallaCancelarEn = "a";
  await ejecutarSincronizacion(ops, [], ahora);
  assert.deepEqual(tel.intentosCancelar, ["a", "b", "c"]);
  assert.deepEqual(tel.cancelados, ["b", "c"]);
  assert.deepEqual([...tel.pendientes], ["a"]);
  tel.fallaCancelarEn = null;
  await ejecutarSincronizacion(ops, [], ahora);
  assert.deepEqual([...tel.pendientes], []);
});

test("R4 vigencia: una sincronización lenta y vencida no guarda el registro; la siguiente sí", { timeout: 2000 }, async () => {
  const { tel, ops } = telefonoFalso();
  let liberar = () => {};
  const atascado = new Promise<void>((resolver) => { liberar = resolver; });
  // La primera se queda colgada al programar: vence y la segunda corre con el mismo teléfono y el mismo registro.
  const lenta: OperacionesAvisos = { ...ops, programar: async (aviso) => { await atascado; await ops.programar(aviso); } };
  const ejecuciones: Promise<void>[] = [];
  const sincronizar = enSerie(async (vigente: () => boolean, operaciones: OperacionesAvisos, deseados: Notificacion[]) => {
    const ejecucion = ejecutarSincronizacion(operaciones, deseados, ahora, vigente);
    ejecuciones.push(ejecucion);
    await ejecucion;
  }, 20);
  const vencida = sincronizar(lenta, [deseado("uno")]);
  const siguiente = sincronizar(ops, [deseado("dos")]);
  await assert.rejects(vencida, /tardó más de 20 ms/);
  await siguiente;
  assert.deepEqual([...tel.registro.keys()], ["dos"]);
  liberar();
  await ejecuciones[0];
  assert.deepEqual([...tel.registro.keys()], ["dos"], "la vencida no guarda encima del registro de la siguiente");
});
