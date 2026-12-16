import assert from "node:assert/strict";
import test from "node:test";
import { iniciarDatos } from "../src/datos/garaje.ts";
import {
  avisosVisibles, borrarCarro, borrarEvento, cantidad, cantidadSegura, centavos, centavosSeguros, claveTrabajo, dinero, guardarAviso, guardarCarro,
  guardarEvento, leerCarros, leerEvento, leerEventos, leerUltimaCarga, montoValido, odometroActual, preciosAnteriores, totalItems, totalTrasQuitar,
  type Carro, type DetalleEvento,
} from "../src/datos/bitacora.ts";
import { abrirMemoria } from "./sqlite.mts";

const carro = (id: string): Carro => ({ id, apodo: id, marca: null, modelo: null, anio: null, motor: null, combustible: "gasolina", transmision: null, traccion: null, foto: null, fotoEncuadre: null, color: "plata", carroceria: null, kmLitroEstimado: null, referenciaConsumoId: null });
const archivo = "d9704334-9c58-4e59-a35a-713dcabb85d9.png";
const servicio: DetalleEvento = {
  id: "servicio", carroId: "A", tipo: "mantenimiento", fecha: "2026-11-14", odometro: 25000,
  costo: null, titulo: "Servicio de 25,000 km", notas: null, litros: null, lleno: null, recordatorioId: null,
  items: [{ descripcion: "Aceite", costo: 4500 }, { descripcion: "Filtro", costo: 1200 }], fotos: [archivo],
};

test("el atajo sugiere el último recibo elegible del mismo carro y no arrastra los datos del tramo", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    await guardarCarro(db, carro("B"));
    const hoy = "2026-11-16";
    assert.equal(await leerUltimaCarga(db, "A", hoy), null);
    const carga = { ...servicio, id: "carga", tipo: "combustible" as const, costo: 2500, litros: 21.75, lleno: 1, items: [], fotos: [] };
    await guardarEvento(db, carga);
    await guardarEvento(db, { ...carga, id: "futura", fecha: "2026-11-17", costo: 4800 });
    await guardarEvento(db, { ...carga, id: "ajena", carroId: "B", fecha: hoy, costo: 3300 });
    assert.deepEqual({ ...await leerUltimaCarga(db, "A", hoy) }, { fecha: carga.fecha, costo: 2500, litros: 21.75 });
    const minima = { ...carga, id: "minima", fecha: hoy, costo: 1000, litros: null, odometro: null, lleno: null };
    await guardarEvento(db, minima);
    assert.deepEqual({ ...await leerUltimaCarga(db, "A", hoy) }, { fecha: hoy, costo: 1000, litros: null });
    await assert.rejects(guardarEvento(db, minima));
    assert.equal((await leerEventos(db, "A")).length, 3);
  } finally {
    sqlite.close();
  }
});

test("un servicio con dos trabajos cumple su recordatorio y se edita sin mezclarse con otro carro", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    await guardarCarro(db, { ...carro("B"), marca: "Marca ficticia" });
    assert.deepEqual((await leerCarros(db)).map((c) => c.id), ["A", "B"]);
    await guardarEvento(db, servicio);
    assert.equal((await leerEvento(db, servicio.id, "A"))?.costo, 5700);
    assert.deepEqual(await leerEventos(db, "B"), []);
    assert.equal(await leerEvento(db, servicio.id, "B"), null);

    const base = { titulo: "Aceite", fecha: "2026-11-14", cadaDias: null, cadaKm: 5000, desdeKm: 20000 };
    await guardarAviso(db, { ...base, id: "aceite-A", carroId: "A" });
    await guardarAviso(db, { ...base, id: "aceite-B", carroId: "B" });
    assert.equal((await avisosVisibles(db, "A"))[0].vence?.km, 25000);
    await assert.rejects(guardarEvento(db, { ...servicio, recordatorioId: "aceite-B" }, true), /de este carro/);
    await assert.rejects(guardarEvento(db, { ...servicio, recordatorioId: "aceite-A", odometro: null }, true), /odómetro/);

    const cambio = { ...servicio, recordatorioId: "aceite-A", items: [...servicio.items, { descripcion: "Revisión", costo: 300 }] };
    await guardarEvento(db, cambio, true);
    assert.deepEqual((await avisosVisibles(db, "A"))[0].vence, { fecha: null, km: 30000 });
    assert.equal((await avisosVisibles(db, "B"))[0].vence?.km, 25000);
    await iniciarDatos(db);
    assert.equal((await leerEventos(db, "A")).length, 1);
    assert.equal((await leerEvento(db, servicio.id, "A"))?.costo, 6000);
    assert.equal((await leerEvento(db, servicio.id, "A"))?.items.length, 3);

    // Un error de persistencia en una foto debe revertir también el cambio de trabajos y monto.
    await assert.rejects(guardarEvento(db, { ...cambio, items: [], fotos: [archivo, archivo] }, true));
    assert.equal((await leerEvento(db, servicio.id, "A"))?.items.length, 3);
    assert.equal((await leerEvento(db, servicio.id, "A"))?.costo, 6000);
    assert.deepEqual(await borrarEvento(db, servicio.id, "A"), [archivo]);
    assert.equal((await avisosVisibles(db, "A"))[0].vence?.km, 25000);
    assert.deepEqual(await leerEventos(db, "A"), []);

    await guardarCarro(db, { ...carro("A"), foto: archivo }, true);
    assert.deepEqual(await borrarCarro(db, "A"), [archivo]);
    assert.deepEqual((await leerCarros(db)).map((c) => c.id), ["B"]);
  } finally { sqlite.close(); }
});

test("monto parcial, fechas reales y recordatorios por fecha, km, ambos y únicos", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    assert.equal(centavos("20,05"), 2005);
    assert.throws(() => centavos("10.005"), /Revisa los montos/);
    assert.equal(cantidad("3,125", 3), 3.125);
    const carga = {
      ...servicio, id: "g", tipo: "combustible" as const, titulo: null, odometro: null,
      costo: 2000, items: [], fotos: [], litros: null, lleno: null,
    };
    await guardarEvento(db, carga);
    const guardada = await leerEvento(db, "g", "A");
    assert.equal(guardada?.costo, 2000);
    assert.equal(guardada?.litros, null);
    assert.equal(guardada?.lleno, null);
    await assert.rejects(guardarEvento(db, { ...carga, fecha: "2026-02-30" }, true), /fecha válida/);
    const base = { carroId: "A", titulo: "Aviso", fecha: "2026-11-14", cadaDias: null, cadaKm: null, desdeKm: null };
    await guardarAviso(db, { ...base, id: "mes", cadaDias: 30 });
    await guardarAviso(db, { ...base, id: "ambos", cadaDias: 180, cadaKm: 5000, desdeKm: 20000 });
    await guardarAviso(db, { ...base, id: "placa", fecha: "2027-03-01" });
    await guardarAviso(db, { ...base, id: "km", cadaKm: 5000, desdeKm: 22000 });
    assert.deepEqual((await avisosVisibles(db, "A", "2026-11-14")).map(({ id, vence }) => [id, vence]), [
      ["mes", { fecha: "2026-12-14", km: null }], ["placa", { fecha: "2027-03-01", km: null }],
      ["ambos", { fecha: "2027-05-13", km: 25000 }], ["km", { fecha: null, km: 27000 }],
    ]);
    const conKm = await avisosVisibles(db, "A", "2026-11-14", 26900);
    assert.equal(conKm.find((a) => a.id === "km")?.faltanKm, 100);
    assert.equal(conKm.find((a) => a.id === "ambos")?.vencido, true);
  } finally { sqlite.close(); }
});

test("un carro nuevo guarda sus km de hoy junto con él, y cada registro pide lo que le da sentido", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    const changan: Carro = { ...carro("C"), apodo: "Changan CS35 Plus", marca: "Changan", modelo: "CS35 Plus", anio: 2024, motor: "1.4 L turbo" };
    const confirmado = { ...changan, referenciaConsumoId: "version-ficticia" };
    await guardarCarro(db, confirmado, false, 18250);
    assert.equal(await odometroActual(db, "C"), 18250);
    assert.equal((await leerEventos(db, "C"))[0].tipo, "odometro");
    assert.equal((await leerCarros(db))[0].combustible, "gasolina");
    assert.equal((await leerCarros(db))[0].referenciaConsumoId, "version-ficticia");
    await guardarCarro(db, { ...confirmado, color: "vino", carroceria: "suv" }, true);
    assert.equal((await leerCarros(db))[0].color, "vino");
    assert.equal((await leerCarros(db))[0].carroceria, "suv");
    assert.equal((await leerCarros(db))[0].referenciaConsumoId, "version-ficticia");
    await guardarCarro(db, { ...confirmado, combustible: "electrico" }, true);
    assert.equal((await leerCarros(db))[0].referenciaConsumoId, null);
    await assert.rejects(guardarCarro(db, { ...changan, color: "inventado" as never }, true), /color/);
    await assert.rejects(guardarCarro(db, { ...changan, carroceria: "bus" as never }, true), /forma/);

    // Si los km no son válidos no queda un carro a medias.
    await assert.rejects(guardarCarro(db, { ...changan, id: "D" }, false, -5), /km del tablero/);
    assert.deepEqual((await leerCarros(db)).map((c) => c.id), ["C"]);
    await assert.rejects(guardarCarro(db, { ...changan, id: "E", combustible: "kerosene" as never }), /combustible/);

    const base = { ...servicio, carroId: "C", fotos: [] };
    await assert.rejects(guardarEvento(db, { ...base, id: "m", items: [] }), /al menos un trabajo/);
    await assert.rejects(guardarEvento(db, { ...base, id: "r", tipo: "reparacion", titulo: null, items: [] }), /qué se reparó/);
    await assert.rejects(guardarEvento(db, { ...base, id: "f", tipo: "falla", titulo: null, items: [] }), /qué le pasa/);
    await guardarEvento(db, { ...base, id: "r2", tipo: "reparacion", titulo: "Brazos del amortiguador", items: [] });
    assert.equal((await leerEvento(db, "r2", "C"))?.titulo, "Brazos del amortiguador");
  } finally { sqlite.close(); }
});

test("preciosAnteriores da el último costo de cada trabajo del mismo carro, sin el evento en edición", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    await guardarCarro(db, carro("B"));
    await guardarEvento(db, { ...servicio, id: "viejo", fecha: "2026-05-10", odometro: 20000, fotos: [],
      items: [{ descripcion: "Cambio de aceite", costo: 4500 }, { descripcion: "Filtro", costo: null }] });
    await guardarEvento(db, { ...servicio, id: "nuevo", fecha: "2026-11-14", odometro: 25000, fotos: [],
      items: [{ descripcion: "  cambio  de ACEITE ", costo: 5700 }] });
    await guardarEvento(db, { ...servicio, id: "ajeno", carroId: "B", fecha: "2026-12-01", odometro: 30000, fotos: [],
      items: [{ descripcion: "Cambio de aceite", costo: 9900 }] });
    const precios = await preciosAnteriores(db, "A");
    assert.deepEqual(precios.get(claveTrabajo("Cambio de aceite")), { costo: 5700, fecha: "2026-11-14", total: 5700 });
    assert.equal(precios.has(claveTrabajo("Filtro")), false);
    const editando = await preciosAnteriores(db, "A", "nuevo");
    assert.deepEqual(editando.get("cambio de aceite"), { costo: 4500, fecha: "2026-05-10", total: 4500 });
  } finally { sqlite.close(); }
});

test("H14: «1,250.00» y «1,250» son 125000 centavos, y lo vacío es null", () => {
  assert.equal(centavos("1,250.00"), 125000);
  assert.equal(centavos("1,250"), 125000);
  assert.equal(centavos(""), null);
});

test("H14: «45.678» es inválido y se marca; nunca queda como NaN", () => {
  assert.throws(() => centavos("45.678"), /Revisa los montos/);
  assert.throws(() => centavos("10.005"), /Revisa los montos/);
});

test("H14: km y litros con miles, y las versiones que no lanzan dan null o aceptan válido", () => {
  assert.equal(cantidad("1,250"), 1250);
  assert.equal(cantidad("1,250.5", 1), 1250.5);
  assert.equal(cantidad("3,125", 3), 3.125);
  assert.throws(() => cantidad("1.5"), /Revisa los montos/);
  assert.equal(montoValido("45.678", 2), false);
  assert.equal(montoValido("", 2), true);
  assert.equal(cantidadSegura("45.678", 2), null);
  assert.equal(cantidadSegura("1,250.00", 2), 1250);
  assert.equal(centavosSeguros("45.678"), null);
  assert.equal(centavosSeguros("1,250.00"), 125000);
});

test("H14: totalItems no produce NaN con montos de Panamá", () => {
  assert.equal(totalItems([{ descripcion: "Aceite", costo: centavos("1,250.00") }, { descripcion: "Filtro", costo: null }]), 125000);
});

test("H09: al quedar un solo trabajo con monto, su monto pasa al total; avisa solo si el total era otro valor escrito a mano", () => {
  const anteriores = [{ costo: "20" }, { costo: "10" }];
  const queda = [{ costo: "20" }];
  // Total vacío o igual a la suma anterior: pasa sin aviso.
  assert.deepEqual(totalTrasQuitar("", anteriores, queda), { total: "20", ajustado: false });
  assert.deepEqual(totalTrasQuitar("  ", anteriores, queda), { total: "20", ajustado: false });
  assert.deepEqual(totalTrasQuitar("30", anteriores, queda), { total: "20", ajustado: false });
  assert.deepEqual(totalTrasQuitar("30.00", anteriores, queda), { total: "20", ajustado: false });
  // Otro valor escrito a mano: pasa y se avisa.
  assert.deepEqual(totalTrasQuitar("60", anteriores, queda), { total: "20", ajustado: true });
  // Sin monto en el trabajo que queda, o con más de uno: el total no se toca.
  assert.deepEqual(totalTrasQuitar("60", anteriores, [{ costo: "" }]), { total: "60", ajustado: false });
  assert.deepEqual(totalTrasQuitar("", [{ costo: "" }, { costo: "" }], [{ costo: "" }]), { total: "", ajustado: false });
  assert.deepEqual(totalTrasQuitar("", [{ costo: "20" }, { costo: "10" }, { costo: "5" }], [{ costo: "20" }, { costo: "10" }]),
    { total: "", ajustado: false });
});

test("R3: si el total ya es el monto que queda, no cambia de valor y no avisa de ajuste", () => {
  const anteriores = [{ costo: "20" }, { costo: "10" }];
  const queda = [{ costo: "20" }];
  assert.deepEqual(totalTrasQuitar("20", anteriores, queda), { total: "20", ajustado: false });
  assert.deepEqual(totalTrasQuitar("20.00", anteriores, queda), { total: "20", ajustado: false });
});

test("R2: odometroActual ignora lecturas con fecha posterior a hoy, como kmActual", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    const lectura = (id: string, fecha: string, odometro: number): DetalleEvento => ({
      id, carroId: "A", tipo: "odometro", fecha, odometro, costo: null, titulo: null, notas: null, litros: null, lleno: null,
      recordatorioId: null, items: [], fotos: [],
    });
    await guardarEvento(db, lectura("pasada", "2026-12-10", 15500), false, "2026-12-10");
    await guardarEvento(db, lectura("futura", "2026-12-20", 99999), false, "2026-12-20");
    assert.equal(await odometroActual(db, "A", "2026-12-15"), 15500);
    assert.equal(await odometroActual(db, "A", "2026-12-20"), 99999);
  } finally { sqlite.close(); }
});

test("H14: dinero de un valor no finito no imprime $NaN", () => {
  assert.equal(dinero(5700), "$57.00");
  assert.equal(dinero(Number.NaN), "—");
});

test("preciosAnteriores trae el total del servicio para dar contexto al precio de un trabajo", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    await guardarEvento(db, { ...servicio, id: "completo", fecha: "2026-12-20", odometro: 26000, costo: 6000, fotos: [],
      items: [{ descripcion: "Cambio de aceite", costo: 4500 }, { descripcion: "Filtro de aceite", costo: 1200 }] }, false, "2026-12-20");
    assert.deepEqual((await preciosAnteriores(db, "A")).get("cambio de aceite"), { costo: 4500, fecha: "2026-12-20", total: 6000 });
  } finally { sqlite.close(); }
});

test("H03: un registro con fecha posterior a hoy se rechaza; el de hoy se guarda", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    const base = { ...servicio, carroId: "A", fotos: [], recordatorioId: null };
    await assert.rejects(guardarEvento(db, { ...base, id: "futuro", fecha: "2026-12-16" }, false, "2026-12-15"), /La fecha no puede ser después de hoy\./);
    await guardarEvento(db, { ...base, id: "hoy", fecha: "2026-12-15" }, false, "2026-12-15");
    assert.deepEqual((await leerEventos(db, "A")).map((e) => e.id), ["hoy"]);
  } finally { sqlite.close(); }
});

test("H11: un cumplimiento con fecha futura no mueve el próximo aviso de Recordatorios", async () => {
  const { db, sqlite } = abrirMemoria();
  try {
    await iniciarDatos(db);
    await guardarCarro(db, carro("A"));
    await guardarAviso(db, { id: "aceite-A", carroId: "A", titulo: "Aceite", fecha: "2026-11-01", cadaDias: 90, cadaKm: null, desdeKm: null });
    // Un registro con fecha futura pudo quedar guardado antes de la validación: no debe contar.
    sqlite.exec(`INSERT INTO eventos (id, carro_id, tipo, fecha, costo_centavos, recordatorio_id, creado_ms) VALUES
      ('pasado', 'A', 'mantenimiento', '2026-12-01', 4500, 'aceite-A', 1),
      ('futuro', 'A', 'mantenimiento', '2026-12-20', 4500, 'aceite-A', 2)`);
    assert.equal((await avisosVisibles(db, "A", "2026-12-15"))[0].vence?.fecha, "2027-03-01");
  } finally { sqlite.close(); }
});
