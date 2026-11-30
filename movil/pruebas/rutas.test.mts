import assert from "node:assert/strict";
import test from "node:test";
import { acumular, estimarCombustible, sinMedicion, velocidad, type Punto } from "../src/rutas/medicion.ts";
import { guardarViaje, leerViaje, leerViajes, type Viaje } from "../src/rutas/datos.ts";
import { iniciarDatos } from "../src/datos/garaje.ts";
import { guardarCarro, hoyLocal, type Carro } from "../src/datos/bitacora.ts";
import { capturarEstimaciones, combustibleDelViaje, estimacionAlIniciar } from "../src/rutas/combustible.ts";
import { referenciasConsumo } from "../src/datos/consumo-referencias.ts";
import { abrirMemoria } from "./sqlite.mts";

const inicio = Date.UTC(2026, 10, 14, 15);
const referencia = referenciasConsumo.find(r => r.marca === "Nissan" && r.modelo === "Sentra"
  && r.anio === 2024 && r.transmision === "cvt" && /canad/i.test(r.mercado))!;
const carro: Carro = {
  id: "sentra-qa", apodo: "Mi Sentra", marca: "Nissan", modelo: "Sentra", anio: 2024, motor: "2.0 L",
  transmision: "cvt", traccion: "delantera", combustible: "gasolina", color: "plata", carroceria: "sedan",
  foto: null, fotoEncuadre: null, referenciaConsumoId: referencia.id, kmLitroEstimado: null,
};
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
  const { db, sqlite } = abrirMemoria();
  try {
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

test("un viaje usa su último precio completo y rendimiento fiable al inicio, conserva las fuentes y sigue al carro al borrarlo", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro);
    await guardarCarro(db, { ...carro, id: "otro" });
    const fecha = hoyLocal(new Date(inicio));
    const antes = "2026-11-12", cierre = "2026-11-13";
    const carga = sqlite.prepare(`INSERT INTO eventos (id,carro_id,tipo,fecha,creado_ms,litros,costo_centavos,tanque_lleno,odometro_km)
      VALUES (?,?,'combustible',?,?,?,?,?,?)`);
    carga.run("base", carro.id, antes, inicio - 5, 20, 1700, 1, 10000);
    carga.run("cierre", carro.id, cierre, inicio - 4, 30, 2850, 1, 10360);
    carga.run("precio", carro.id, fecha, inicio - 3, 10, 1100, 0, null);
    carga.run("incompleta", carro.id, fecha, inicio - 2, null, 1500, 0, null);
    carga.run("otro", "otro", fecha, inicio - 1, 10, 1800, 0, null);
    carga.run("despues", carro.id, fecha, inicio + 1, 30, 9000, 1, 10400);
    carga.run("futura", carro.id, "2026-11-15", inicio - 1, 30, 9000, 1, 10400);

    const est = await estimacionAlIniciar(db, carro, inicio);
    assert.equal(est.kmLitro, 12);
    assert.equal(est.precioLitro, 1.1);
    assert.deepEqual(est.contexto.consumo, { tipo: "medido", desde: antes, hasta: cierre });
    assert.deepEqual(est.contexto.carga, { id: "precio", fecha });
    const anteriorSinHora = await estimacionAlIniciar(db, carro, inicio, cierre, true);
    assert.equal(anteriorSinHora.contexto.consumo?.tipo, "referencia");
    assert.deepEqual(anteriorSinHora.contexto.carga, { id: "base", fecha: antes });
    const viaje: Viaje = {
      id: "307550e7-5a9d-41f5-8b5f-b4b51fda937b", nombre: "Al Valle", inicioMs: inicio,
      metros: 24000, segundos: null, maximaKmh: null, origen: "manual", parcial: false, ...est,
    };
    const libre: Viaje = { ...viaje, id: "c46d7332-8303-4d14-9d58-cda10254ef80", contexto: null, kmLitro: null, precioLitro: null };
    await guardarViaje(db, viaje);
    await guardarViaje(db, libre);
    sqlite.exec("UPDATE carros SET apodo = 'Otro apodo'; DELETE FROM eventos WHERE id = 'precio'");
    await iniciarDatos(db);
    const editado = { ...viaje, metros: 48000 };
    await guardarViaje(db, editado);
    await assert.rejects(guardarViaje(db, { ...viaje, contexto: { ...est.contexto, carroId: "otro" } }));
    assert.deepEqual(await leerViaje(db, viaje.id), editado);
    assert.equal(sqlite.prepare("SELECT carro_id FROM viajes WHERE id=?").get(viaje.id)?.carro_id, carro.id);
    assert.deepEqual(estimarCombustible(editado.metros, editado.kmLitro, editado.precioLitro), { litros: 4, centavos: 440 });
    sqlite.prepare("DELETE FROM carros WHERE id=?").run(carro.id);
    assert.deepEqual(await leerViajes(db), [libre]);
  } finally {
    sqlite.close();
  }
});

test("referencia confirmada sin precio da litros, estimado legado del carro no se usa y eléctrico no consulta gasolina", () => {
  const est = combustibleDelViaje(carro, [], "2026-11-14");
  assert.equal(est.contexto.consumo?.tipo, "referencia");
  assert.equal(est.kmLitro, 100 / referencia.litrosCienKm);
  assert.equal(est.precioLitro, null);
  assert.equal(estimarCombustible(24000, est.kmLitro, est.precioLitro)?.centavos, null);
  assert.equal(combustibleDelViaje({ ...carro, referenciaConsumoId: null, kmLitroEstimado: 12 }, [], "2026-11-14").kmLitro, null);
  const electrico = combustibleDelViaje({ ...carro, combustible: "electrico" }, [], "2026-11-14");
  assert.equal(electrico.contexto.combustible, "electrico");
  assert.equal(electrico.kmLitro, null);
  assert.equal(electrico.precioLitro, null);
});

test("GPS congela el recibo anterior al arranque y excluye cargas pasadas anotadas después; manual de hoy usa lo disponible al abrir", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro);
    const salidaGPS = new Date(2026, 10, 14, 8).getTime();
    const regreso = new Date(2026, 10, 14, 15).getTime();
    const aperturaManual = new Date(2026, 10, 14, 20).getTime();
    const fecha = hoyLocal(new Date(salidaGPS));
    const carga = sqlite.prepare(`INSERT INTO eventos (id,carro_id,tipo,fecha,creado_ms,litros,costo_centavos)
      VALUES (?,?,'combustible',?,?,10,?)`);
    carga.run("recibo", carro.id, "2026-11-12", salidaGPS - 1000, 1000);
    const gps = await capturarEstimaciones(db, [carro], salidaGPS);
    sqlite.exec("UPDATE eventos SET costo_centavos = 1110 WHERE id = 'recibo'");
    carga.run("ayer-anotado-al-regresar", carro.id, "2026-11-13", regreso, 1400);
    carga.run("despues-de-viajar", carro.id, fecha, regreso, 1500);
    const usandoSoloCorte = await estimacionAlIniciar(db, carro, salidaGPS);
    assert.equal(usandoSoloCorte.contexto.carga?.id, "recibo");
    assert.equal(Math.round(usandoSoloCorte.precioLitro! * 100), 111);
    assert.equal(gps.get(carro.id)?.precioLitro, 1);
    const manual = await capturarEstimaciones(db, [carro], aperturaManual);
    assert.equal(manual.get(carro.id)?.contexto.carga?.id, "despues-de-viajar");
    assert.equal(manual.get(carro.id)?.precioLitro, 1.5);
  } finally {
    sqlite.close();
  }
});
