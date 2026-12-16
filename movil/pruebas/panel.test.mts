import assert from "node:assert/strict";
import test from "node:test";
import { consumoDelCarro, costoPorKm, decidirGuardado, gastoDelMes, grupoFecha, kmActual, kmEstimado, proximoVencimiento, revisarLectura, textoServicio } from "../src/datos/panel.ts";
import type { Aviso, Carro, Evento } from "../src/datos/bitacora.ts";
import { identidadConsumo, kilometrosPorLitro, litrosPorCien, versionesDe } from "../src/datos/consumo.ts";
import { referenciasConsumo, type ReferenciaConsumo } from "../src/datos/consumo-referencias.ts";
const hoy = "2026-11-15";
const evento = (id: string, campos: Partial<Evento> = {}): Evento => ({ id, carroId: "ficticio", tipo: "odometro", fecha: hoy, odometro: null, costo: null, titulo: null, notas: null, litros: null, lleno: null, recordatorioId: null, ...campos });
const aviso: Aviso = { id: "aceite", carroId: "ficticio", titulo: "Servicio ficticio", cadaDias: 30, cadaKm: 5000, fecha: "2026-11-01", desdeKm: 10000 };
const carro: Carro = {
  id: "ficticio", apodo: "Mi carro", marca: "Marca ficticia", modelo: "Modelo ficticio", anio: 2025, motor: "2.0 L",
  combustible: "gasolina", foto: null, fotoEncuadre: null, color: "plata", carroceria: null, transmision: "cvt", traccion: null,
  kmLitroEstimado: 12, referenciaConsumoId: null,
};
const referencia: ReferenciaConsumo = {
  id: "2025-base", marca: "Marca ficticia", modelo: "Modelo ficticio", anio: 2025, combustible: "gasolina",
  version: "Base 2.0 L CVT", motor: "2 L", cilindrada: 2, transmision: "cvt", mercado: "País ficticio",
  litrosCienKm: 8, ciclo: "Combinado ficticio", fuente: "Fabricante ficticio", url: "https://example.org/version",
};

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

test("consumo de lleno a lleno suma parciales y corta tramos con datos insuficientes", () => {
  const carga = (id: string, fecha: string, odometro: number | null, litros: number | null, lleno: number | null) => evento(id, { tipo: "combustible", fecha, odometro, litros, lleno });
  const a = carga("a", "2026-11-01", 10000, 40, 1);
  const b = carga("b", "2026-11-05", 10200, 20, 0);
  const c = carga("c", "2026-11-10", 10500, 30, 1);
  const confirmado = { ...carro, referenciaConsumoId: referencia.id };
  const resultado = consumoDelCarro([c, b, a], confirmado, hoy, [referencia]);
  assert.deepEqual(resultado, { valor: 10, etiqueta: "medido", desde: a.fecha, hasta: c.fecha });
  assert.equal(litrosPorCien(resultado!.valor), "10 L/100 km");
  assert.equal(kilometrosPorLitro(resultado!.valor), "10 km/L");
  assert.equal(consumoDelCarro([c, { ...b, odometro: null }, a], carro, hoy)?.valor, 10);
  assert.equal(consumoDelCarro([c, { ...b, litros: null }, a], carro, hoy), null);
  assert.equal(consumoDelCarro([c, { ...b, lleno: 1, odometro: null }, a], carro, hoy), null);
  assert.equal(consumoDelCarro([{ ...c, odometro: 10100 }, b, a], carro, hoy), null);
  assert.equal(consumoDelCarro([{ ...c, carroId: "otro" }, b, a], carro, hoy), null);
  assert.equal(consumoDelCarro([{ ...c, fecha: "2026-11-16" }, b, a], carro, hoy), null);
  assert.equal(consumoDelCarro([c, b, a], { ...confirmado, combustible: "electrico" }, hoy, [referencia]), null);
});

test("la referencia exige versión elegida y datos compatibles, fuera de la medición", () => {
  const catalogo = [referencia, { ...referencia, id: "2025-otro-mercado", mercado: "Otro mercado" }];
  assert.equal(versionesDe(carro, catalogo).length, 2);
  assert.equal(versionesDe({ ...carro, motor: "2.0 L turbo" }, catalogo).length, 0);
  assert.equal(versionesDe({ ...carro, motor: "2.5 L" }, [{ ...referencia, motor: undefined }]).length, 0);
  assert.equal(versionesDe({ ...carro, transmision: "manual" }, catalogo).length, 0);
  assert.equal(versionesDe({ ...carro, motor: "2.0L" }, catalogo).length, 2);
  assert.equal(identidadConsumo({ ...carro, motor: "2,0l" }), identidadConsumo(carro));
  assert.equal(consumoDelCarro([], carro, hoy, catalogo), null);
  assert.equal(consumoDelCarro([], { ...carro, referenciaConsumoId: referencia.id, anio: 2024 }, hoy, catalogo), null);
  assert.deepEqual(consumoDelCarro([], { ...carro, referenciaConsumoId: referencia.id }, hoy, catalogo),
    { valor: 12.5, etiqueta: "estimado", referencia });
});

test("cargas del mismo día usan el odómetro y una posición ambigua no reemplaza el tramo previo", () => {
  const carga = (id: string, fecha: string, odometro: number | null, litros: number, lleno: 0 | 1) =>
    evento(id, { tipo: "combustible", fecha, odometro, litros, lleno });
  const a = carga("a", "2026-11-01", 1000, 30, 1);
  const b = carga("b", "2026-11-04", 1200, 20, 1);
  const parcial = carga("c", hoy, 1420, 10, 0);
  const c = carga("d", hoy, 1400, 25, 1);
  const d = carga("e", hoy, 1500, 30, 1);
  assert.equal(consumoDelCarro([a, b, c, parcial, d], carro, hoy)?.valor, 2.5);
  assert.equal(consumoDelCarro([d, parcial, c, b, a], carro, hoy)?.valor, 2.5);
  for (const odometro of [null, 1400, 1500]) {
    assert.deepEqual(consumoDelCarro([d, c, { ...parcial, odometro }, b, a], carro, hoy),
      { valor: 10, etiqueta: "medido", desde: a.fecha, hasta: b.fecha });
  }
  const parcialAnterior = { ...parcial, fecha: "2026-11-09", odometro: null };
  assert.equal(consumoDelCarro([d, parcialAnterior, b, a], carro, hoy)?.valor, 7.5);
});

test("el catálogo publicado tiene identificadores únicos, versión, mercado, ciclo y fuente HTTPS", () => {
  assert.equal(new Set(referenciasConsumo.map((fila) => fila.id)).size, referenciasConsumo.length);
  for (const fila of referenciasConsumo) {
    assert.match(fila.id, /^[a-z0-9-]{1,120}$/);
    for (const campo of [fila.marca, fila.modelo, fila.version, fila.mercado, fila.ciclo, fila.fuente]) assert.ok(campo.trim());
    assert.ok(Number.isInteger(fila.anio) && fila.anio >= 1900 && fila.anio <= 2100);
    assert.ok(["gasolina", "diesel", "hibrido"].includes(fila.combustible));
    assert.ok(Number.isFinite(fila.litrosCienKm) && fila.litrosCienKm > 0);
    assert.equal(new URL(fila.url).protocol, "https:");
  }
});

test("kmEstimado suma solo viajes confirmados posteriores a la lectura y nunca cuenta desde cero", () => {
  const lectura = evento("lectura", { fecha: "2026-11-10", odometro: 45000 });
  const viaje = (fecha: string, metros: number | null) => ({ fecha, metros });
  assert.deepEqual(kmEstimado([], [viaje("2026-11-12", 9000)], hoy), { lectura: null, extraKm: 0, viajes: 0, km: null, estimado: false });
  const sinViajes = kmEstimado([lectura], [], hoy);
  assert.equal(sinViajes.estimado, false);
  assert.equal(sinViajes.km, 45000);
  const estimado = kmEstimado([lectura], [
    viaje("2026-11-10", 50_000), // mismo día: no sabemos si fue antes o después
    viaje("2026-11-09", 50_000), // anterior
    viaje("2026-11-16", 50_000), // futuro
    viaje("2026-11-12", null), // sin distancia
    viaje("2026-11-12", 20_400), viaje("2026-11-15", 9_700), // cuentan, incluido hoy
  ], hoy);
  assert.deepEqual(estimado, { lectura: { km: 45000, fecha: "2026-11-10" }, extraKm: 30, viajes: 2, km: 45030, estimado: true });
  assert.equal(kmEstimado([lectura], [viaje("2026-11-12", 1499)], hoy).extraKm, 1);
  assert.equal(kmEstimado([lectura], [viaje("2026-11-12", 400)], hoy).estimado, false);
  assert.equal(kmEstimado([lectura], [viaje("2026-11-12", 400)], hoy).km, 45000);
  const empate = kmEstimado([evento("a", { fecha: "2026-11-05", odometro: 45000 }), evento("b", { fecha: "2026-11-12", odometro: 45000 })],
    [viaje("2026-11-08", 5000), viaje("2026-11-14", 3000)], hoy);
  assert.deepEqual([empate.lectura?.fecha, empate.extraKm, empate.viajes], ["2026-11-12", 3, 1]);
  assert.equal(kmEstimado([evento("futura", { fecha: "2026-12-01", odometro: 99999 })], [viaje("2026-12-02", 5000)], hoy).lectura, null);
});

test("proximoVencimiento usa el km que le pasen para calcular cuánto falta", () => {
  const eventos = [evento("km", { odometro: 12500 })];
  assert.equal(proximoVencimiento([aviso], eventos, hoy)!.faltanKm, 2500);
  assert.equal(proximoVencimiento([aviso], eventos, hoy, 12800)!.faltanKm, 2200);
});

test("textoServicio marca como estimado solo lo que depende del km de viajes", () => {
  const soloKm = { ...aviso, cadaDias: null };
  const cerca = proximoVencimiento([soloKm], [], hoy, 14700)!;
  assert.deepEqual(textoServicio(cerca, false), { plazo: "300 km", estado: null });
  assert.deepEqual(textoServicio(cerca, true), { plazo: "≈ 300 km (estimado)", estado: null });
  const pasado = proximoVencimiento([soloKm], [], hoy, 15100)!;
  assert.deepEqual(textoServicio(pasado, true), { plazo: "≈ 0 km (estimado)", estado: "Ya toca (estimado)" });
  assert.deepEqual(textoServicio(pasado, false), { plazo: "0 km", estado: "Ya toca" });
  const lejos = proximoVencimiento([soloKm], [], hoy, 2655)!;
  assert.equal(textoServicio(lejos, false).plazo, "12,345 km");
  const porFecha = proximoVencimiento([{ ...aviso, fecha: "2026-10-01" }], [], hoy, 15100)!;
  assert.deepEqual(textoServicio(porFecha, true), { plazo: "≈ 0 km (estimado) o 0 días", estado: "Ya toca" });
  const ambos = proximoVencimiento([aviso], [evento("km", { odometro: 12500 })], hoy)!;
  assert.equal(textoServicio(ambos, false).plazo, "2,500 km o 16 días");
});

test("costoPorKm usa el consumo y el precio por litro de la última carga con litros", () => {
  const carga = (id: string, fecha: string, odometro: number, costo: number) => evento(id, { tipo: "combustible", fecha, odometro, litros: 30, lleno: 1, costo });
  const eventos = [carga("l1", "2026-11-01", 10000, 3000), carga("l2", "2026-11-10", 10450, 3600)];
  assert.deepEqual(costoPorKm(eventos, carro, hoy), { centavosKm: 8, precioLitro: 120, fecha: "2026-11-10", etiqueta: "medido" });
  assert.equal(costoPorKm([], carro, hoy), null);
  assert.equal(costoPorKm(eventos, { ...carro, combustible: "electrico" }, hoy), null);
});

test("H10: revisarLectura marca una baja o un salto contra la lectura anterior, y nada si es normal", () => {
  const lecturas = [evento("uno", { fecha: "2026-12-01", odometro: 15000 }), evento("cinco", { fecha: "2026-12-05", odometro: 15500 })];
  assert.deepEqual(revisarLectura(lecturas, 15200, "2026-12-10"), { tipo: "baja", anterior: { km: 15500, fecha: "2026-12-05" } });
  assert.equal(revisarLectura(lecturas, 15700, "2026-12-10"), null);
  const unica = [evento("uno", { fecha: "2026-12-01", odometro: 15000 })];
  assert.deepEqual(revisarLectura(unica, 150000, "2026-12-05"), { tipo: "salto", anterior: { km: 15000, fecha: "2026-12-01" }, dias: 4 });
  // 2,000 km por día exactos no son salto; un km más sí.
  assert.equal(revisarLectura(unica, 23000, "2026-12-05"), null);
  assert.deepEqual(revisarLectura(unica, 23001, "2026-12-05"), { tipo: "salto", anterior: { km: 15000, fecha: "2026-12-01" }, dias: 4 });
});

test("H10: revisarLectura no mira la primera lectura, ignora la edición y cuenta lecturas del mismo día", () => {
  assert.equal(revisarLectura([], 15000, "2026-12-05"), null);
  const conError = [evento("uno", { fecha: "2026-12-01", odometro: 15000 }), evento("error", { fecha: "2026-12-05", odometro: 150000 })];
  assert.deepEqual(revisarLectura(conError, 15500, "2026-12-05"), { tipo: "baja", anterior: { km: 150000, fecha: "2026-12-05" } });
  assert.equal(revisarLectura(conError, 15500, "2026-12-05", "error"), null);
  assert.deepEqual(revisarLectura([evento("cinco", { fecha: "2026-12-05", odometro: 15500 })], 15000, "2026-12-05"),
    { tipo: "baja", anterior: { km: 15500, fecha: "2026-12-05" } });
});

test("R2: revisarLectura marca una lectura mayor que una posterior, con la más cercana en fecha", () => {
  const posteriores = [evento("diez", { fecha: "2026-12-10", odometro: 15500 }), evento("doce", { fecha: "2026-12-12", odometro: 15600 })];
  assert.deepEqual(revisarLectura(posteriores, 16000, "2026-12-05"), { tipo: "posterior", siguiente: { km: 15500, fecha: "2026-12-10" } });
  assert.deepEqual(revisarLectura(posteriores, 15600, "2026-12-05"), { tipo: "posterior", siguiente: { km: 15500, fecha: "2026-12-10" } });
  assert.equal(revisarLectura(posteriores, 15400, "2026-12-05"), null);
  assert.equal(revisarLectura(posteriores, 15500, "2026-12-05"), null);
  assert.deepEqual(revisarLectura([posteriores[0]], 16000, "2026-12-05"), { tipo: "posterior", siguiente: { km: 15500, fecha: "2026-12-10" } });
});

test("R2: revisarLectura no cuenta el registro editado al mirar posteriores, y la baja tiene prioridad", () => {
  const posteriores = [evento("diez", { fecha: "2026-12-10", odometro: 15500 }), evento("doce", { fecha: "2026-12-12", odometro: 15600 })];
  assert.deepEqual(revisarLectura(posteriores, 16000, "2026-12-05", "diez"), { tipo: "posterior", siguiente: { km: 15600, fecha: "2026-12-12" } });
  const mixto = [evento("uno", { fecha: "2026-12-01", odometro: 16000 }), evento("diez", { fecha: "2026-12-10", odometro: 15500 })];
  assert.deepEqual(revisarLectura(mixto, 15200, "2026-12-05"), { tipo: "baja", anterior: { km: 16000, fecha: "2026-12-01" } });
});

test("R2: decidirGuardado deja en revisión una lectura sospechosa hasta que la persona la confirma", () => {
  const revision = { tipo: "baja" as const, anterior: { km: 15500, fecha: "2026-12-05" } };
  assert.equal(decidirGuardado(null, false), "guardar");
  assert.equal(decidirGuardado(null, true), "guardar");
  assert.equal(decidirGuardado(revision, false), "revisar");
  assert.equal(decidirGuardado(revision, true), "guardar");
});
