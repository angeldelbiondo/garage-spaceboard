import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";
import { Client, InMemoryTransport, type CallToolResult } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { abrirMemoria } from "./sqlite.mts";
import { iniciarDatos } from "../src/datos/garaje.ts";
import { conteosActuales, datosParaCopia } from "../src/datos/copia.ts";
import { leerCarros, leerEventos } from "../src/datos/bitacora.ts";
import { kmEstimado } from "../src/datos/panel.ts";
import { leerViajesDelCarro } from "../src/rutas/datos.ts";
import { recorridosDe } from "../src/rutas/semanal.ts";
import { cargarGaraje, crearServidor, type Garaje } from "../mcp/garaje-mcp.mts";

// Zona fija: el pie con la fecha local de la copia se prueba igual en cualquier equipo o CI.
process.env.TZ = "America/Panama";

const HOY = "2026-12-14";
const PIE = /Fecha de referencia: 2026-12-14\.$/;
const HERRAMIENTAS = ["historial", "hoja_de_vida", "listar_carros", "precios_anteriores", "recordatorios", "resumen_del_carro"];
const LLAMADAS: [string, Record<string, unknown>][] = [
  ["listar_carros", {}], ["resumen_del_carro", { carro: "uno" }], ["historial", { carro: "uno" }],
  ["hoja_de_vida", { carro: "uno" }], ["recordatorios", { carro: "uno" }], ["precios_anteriores", { carro: "uno" }],
];

// Copia ficticia base: dos carros, un recordatorio y tres registros del carro «uno».
const SQL_BASE = `
  INSERT INTO carros (id, apodo, marca, modelo, anio, combustible, creado_ms) VALUES
    ('uno', 'Corolla QA', 'Toyota', 'Corolla', 2019, 'gasolina', 1),
    ('dos', 'Moto QA', NULL, NULL, NULL, 'gasolina', 2);
  INSERT INTO recordatorios (id, carro_id, titulo, cada_km, fecha, desde_km, activo, creado_ms) VALUES
    ('r1', 'uno', 'Cambio de aceite', 5000, '2026-11-14', 44000, 1, 1);
  INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, costo_centavos, titulo, recordatorio_id, creado_ms) VALUES
    ('e1', 'uno', 'mantenimiento', '2026-11-14', 44000, 5700, 'Cambio de aceite y Filtro de aceite', 'r1', 2);
  INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, creado_ms) VALUES
    ('e2', 'uno', 'odometro', '2026-12-10', 44990, 3);
  INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, costo_centavos, litros, tanque_lleno, creado_ms) VALUES
    ('e3', 'uno', 'combustible', '2026-12-05', 44620, 3200, 30, 1, 4);
  INSERT INTO items (id, evento_id, descripcion, costo_centavos) VALUES
    ('e1-0', 'e1', 'Cambio de aceite', 4500),
    ('e1-1', 'e1', 'Filtro de aceite', 1200);
`;

// Tercer carro con versión confirmada del catálogo (Toyota Corolla 2024, 6.8 L/100 km) y una carga con precio.
const TRES = `
  INSERT INTO carros (id, apodo, marca, modelo, anio, combustible, referencia_consumo_id, creado_ms) VALUES
    ('tres', 'Sedán QA', 'Toyota', 'Corolla', 2024, 'gasolina', 'nrcan-2024-toyota-corolla-hatchback-2-0-av10', 5);
  INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, costo_centavos, litros, tanque_lleno, creado_ms) VALUES
    ('e4', 'tres', 'combustible', '2026-12-05', 1000, 3200, 30, 1, 6);
`;

// Segundo carro con el mismo apodo que «dos»: el apodo ya no elige solo.
const CUATRO = `
  INSERT INTO carros (id, apodo, combustible, creado_ms) VALUES ('cuatro', 'Moto QA', 'gasolina', 7);
`;

// Odómetro del 13 dic en 49,500 km: el aceite (cada 5,000 km desde 44,000) ya venció por km.
const VENCIDO = `
  INSERT INTO eventos (id, carro_id, tipo, fecha, odometro_km, creado_ms) VALUES
    ('e5', 'uno', 'odometro', '2026-12-13', 49500, 8);
`;

type Opciones = { creada?: string; vacia?: boolean; extra?: string };

/** Datos de la copia ficticia. Por defecto: SQL_BASE más un viaje de 30 km el 12 dic 2026 en «uno». */
async function datosDePrueba({ creada, vacia = false, extra }: Opciones = {}) {
  const { db, sqlite } = abrirMemoria();
  await iniciarDatos(db);
  if (!vacia) {
    sqlite.exec(SQL_BASE);
    const viaje = {
      id: randomUUID(), nombre: "Ruta de prueba", inicioMs: Date.UTC(2026, 11, 12, 15), segundos: 1800, metros: 30000,
      maximaKmh: 60, origen: "manual", parcial: false, kmLitro: null, precioLitro: null,
      contexto: { carroId: "uno", apodo: "Corolla QA", combustible: "gasolina", consumo: null, carga: null },
    };
    sqlite.prepare("INSERT INTO viajes (id, inicio_ms, resumen, carro_id) VALUES (?, ?, ?, ?)")
      .run(viaje.id, viaje.inicioMs, JSON.stringify(viaje), "uno");
  }
  if (extra) sqlite.exec(extra);
  const datos = await datosParaCopia(db);
  return creada ? { ...datos, creada } : datos;
}

const zipDe = (datos: unknown) => zipSync({ "datos.json": strToU8(JSON.stringify(datos)) });
const garajeDePrueba = async (opciones?: Opciones): Promise<Garaje> => cargarGaraje(zipDe(await datosDePrueba(opciones)));

/** Conecta cliente y servidor en memoria, usa el cliente y cierra ambos aunque falle. */
async function conCliente<T>(garaje: Garaje, usar: (cliente: Client) => Promise<T>): Promise<T> {
  const [lado, servidor] = InMemoryTransport.createLinkedPair();
  const instancia = crearServidor(garaje, { hoy: HOY });
  await instancia.connect(servidor);
  const cliente = new Client({ name: "prueba", version: "1.0.0" });
  try {
    await cliente.connect(lado);
    return await usar(cliente);
  } finally {
    await cliente.close();
    await instancia.close();
  }
}

const llamar = (cliente: Client, name: string, args: Record<string, unknown> = {}) =>
  cliente.callTool({ name, arguments: args });

const textoDe = (r: CallToolResult) => r.content.map((b) => (b.type === "text" ? b.text : "")).join("\n");
const lineas = (texto: string) => texto.split("\n");
const registros = (texto: string) => lineas(texto).filter((linea) => linea.startsWith("- "));

function contieneLinea(texto: string, linea: string) {
  assert.ok(lineas(texto).includes(linea), `Falta la línea «${linea}». Texto real:\n${texto}`);
}

function contiene(texto: string, fragmento: string) {
  assert.ok(texto.includes(fragmento), `Falta «${fragmento}». Texto real:\n${texto}`);
}

function enOrden(texto: string, esperadas: string[]) {
  let desde = -1;
  for (const linea of esperadas) {
    const posicion = lineas(texto).indexOf(linea);
    assert.ok(posicion > desde, `La línea «${linea}» falta o está fuera de orden. Texto real:\n${texto}`);
    desde = posicion;
  }
}

test("precondición: el kilometraje estimado de la copia sale de la base y es 45020", async () => {
  const garaje = await garajeDePrueba();
  const eventos = await leerEventos(garaje.db, "uno");
  const viajes = await leerViajesDelCarro(garaje.db, "uno");
  assert.equal(kmEstimado(eventos, recorridosDe(viajes), HOY).km, 45020);
});

test("listar_carros: nombra los dos carros con marca, año e id", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "listar_carros"));
    contieneLinea(texto, "2 carros en la copia:");
    contieneLinea(texto, "- Corolla QA: Toyota Corolla 2019 (id: uno)");
    contieneLinea(texto, "- Moto QA (id: dos)");
  });
});

test("listar_carros sin carros: lo dice y termina con la fecha de referencia", async () => {
  await conCliente(await garajeDePrueba({ vacia: true }), async (cliente) => {
    const r = await llamar(cliente, "listar_carros");
    assert.notEqual(r.isError, true, textoDe(r));
    assert.equal(lineas(textoDe(r))[0], "La copia no tiene carros.");
    assert.match(textoDe(r), PIE);
  });
});

test("toda respuesta exitosa termina con la fecha de referencia", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    for (const [name, args] of LLAMADAS) {
      const r = await llamar(cliente, name, args);
      assert.notEqual(r.isError, true, `${name} devolvió error: ${textoDe(r)}`);
      assert.match(textoDe(r), PIE, `${name} no termina con la fecha de referencia`);
    }
  });
});

test("pie: la fecha de la copia es la del día local, no la de UTC", async () => {
  const creada = "2026-12-15T02:30:00.000Z";
  await conCliente(await garajeDePrueba({ creada }), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "listar_carros"));
    // 21:30 del 14 en Panamá: con slice(0, 10) saldría el 15.
    contiene(texto, "Datos de la copia del 2026-12-14. Fecha de referencia: 2026-12-14.");
  });
});

test("resumen_del_carro (uno): gasto, sin consumo ni costo medidos y próximo servicio", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "resumen_del_carro", { carro: "uno" }));
    assert.deepEqual(lineas(texto).slice(0, 6), [
      "Corolla QA (Toyota Corolla 2019)",
      "Kilometraje: ≈ 45,020 km (estimado: tablero 44,990 km + 30 km de viajes).",
      "Gasto de este mes: $32.00.",
      "Consumo: sin dato.",
      "Costo por km: sin dato.",
      "Próximo servicio: Cambio de aceite: pendiente, faltan ≈ 3,980 km (estimado).",
    ]);
  });
});

test("resumen_del_carro (tres): consumo y costo por km con la referencia del catálogo", async () => {
  await conCliente(await garajeDePrueba({ extra: TRES }), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "resumen_del_carro", { carro: "tres" }));
    assert.deepEqual(lineas(texto).slice(0, 6), [
      "Sedán QA (Toyota Corolla 2024)",
      "Kilometraje: 1,000 km (lectura del tablero).",
      "Gasto de este mes: $32.00.",
      "Consumo: 6.8 L/100 km (estimado de referencia: Natural Resources Canada, Canadá, combinado de cinco ciclos).",
      "Costo por km: $0.07 (estimado con el consumo de referencia).",
      "Próximo servicio: sin recordatorios.",
    ]);
  });
});

test("resumen_del_carro sin carro con dos carros: error recuperable que pide cuál", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const r = await llamar(cliente, "resumen_del_carro", {});
    assert.equal(r.isError, true);
    assert.equal(textoDe(r), "Hay 2 carros: Corolla QA, Moto QA. Indica cuál con «carro».");
  });
});

test("apodo con espacios y mayúsculas: «  COROLLA qa » elige el mismo carro", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "resumen_del_carro", { carro: "  COROLLA qa " }));
    assert.equal(lineas(texto)[0], "Corolla QA (Toyota Corolla 2019)");
  });
});

test("apodo ambiguo: error recuperable que lista los carros que coinciden con su id", async () => {
  await conCliente(await garajeDePrueba({ extra: CUATRO }), async (cliente) => {
    const r = await llamar(cliente, "resumen_del_carro", { carro: "Moto QA" });
    assert.equal(r.isError, true);
    assert.equal(textoDe(r), "Hay 2 carros con el apodo «Moto QA»: Moto QA (id: dos), Moto QA (id: cuatro). Indica el id con «carro».");
  });
});

test("vencido sin ruido: el estado va solo, sin «, faltan …», en recordatorios y en el próximo servicio", async () => {
  await conCliente(await garajeDePrueba({ extra: VENCIDO }), async (cliente) => {
    const recordatorios = textoDe(await llamar(cliente, "recordatorios", { carro: "uno" }));
    contieneLinea(recordatorios, "- Cambio de aceite: Ya toca");

    const resumen = textoDe(await llamar(cliente, "resumen_del_carro", { carro: "uno" }));
    contieneLinea(resumen, "Próximo servicio: Cambio de aceite: Ya toca.");
  });
});

test("historial: registros del más reciente al más antiguo, con su formato", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "historial", { carro: "uno" }));
    enOrden(texto, [
      "3 registros de Corolla QA:",
      "- 2026-12-10 · Kilometraje · 44,990 km",
      "- 2026-12-05 · Combustible · 44,620 km · $32.00 · 30 L",
      "- 2026-11-14 · Mantenimiento · Cambio de aceite y Filtro de aceite · 44,000 km · $57.00",
    ]);
  });
});

test("historial: filtros por tipo, por fechas y carro sin registros", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const combustible = "- 2026-12-05 · Combustible · 44,620 km · $32.00 · 30 L";
    const porTipo = textoDe(await llamar(cliente, "historial", { carro: "uno", tipo: "combustible" }));
    contieneLinea(porTipo, "1 registro de Corolla QA:");
    assert.deepEqual(registros(porTipo), [combustible]);

    const porFecha = textoDe(await llamar(cliente, "historial", { carro: "uno", desde: "2026-12-01", hasta: "2026-12-06" }));
    assert.deepEqual(registros(porFecha), [combustible]);

    const vacio = textoDe(await llamar(cliente, "historial", { carro: "dos" }));
    contieneLinea(vacio, "Moto QA no tiene registros con ese filtro.");
  });
});

test("historial: el rango es inclusivo y el tipo no distingue mayúsculas", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const combustible = "- 2026-12-05 · Combustible · 44,620 km · $32.00 · 30 L";
    const mismoDia = textoDe(await llamar(cliente, "historial", { carro: "uno", desde: "2026-12-05", hasta: "2026-12-05" }));
    assert.deepEqual(registros(mismoDia), [combustible]);

    const mayusculas = textoDe(await llamar(cliente, "historial", { carro: "uno", tipo: "COMBUSTIBLE" }));
    assert.deepEqual(registros(mayusculas), [combustible]);
  });
});

test("historial: desde posterior a hasta es un error recuperable", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const r = await llamar(cliente, "historial", { carro: "uno", desde: "2026-12-06", hasta: "2026-12-01" });
    assert.equal(r.isError, true);
    assert.equal(textoDe(r), "«desde» (2026-12-06) es posterior a «hasta» (2026-12-01).");
  });
});

test("historial con limite 1: muestra el más reciente y lo dice", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "historial", { carro: "uno", limite: 1 }));
    assert.equal(lineas(texto)[0], "3 registros de Corolla QA (muestro el más reciente):");
    assert.deepEqual(registros(texto), ["- 2026-12-10 · Kilometraje · 44,990 km"]);
  });
});

test("historial: un límite fuera de 1 a 200 es error de entrada", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    for (const limite of [0, 500]) {
      const r = await llamar(cliente, "historial", { carro: "uno", limite });
      assert.equal(r.isError, true, `limite ${limite} debía fallar`);
    }
  });
});

test("hoja_de_vida: historia del carro con sus datos, el tablero, el servicio y el total", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "hoja_de_vida", { carro: "uno" }));
    contieneLinea(texto, "Hoja de vida · Corolla QA");
    contieneLinea(texto, "Toyota Corolla · 2019");
    contieneLinea(texto, "Kilometraje del tablero: 44,990 km (10 dic 2026)");
    contieneLinea(texto, "Desde entonces, unos 30 km más en 1 viaje registrado en la app.");
    contieneLinea(texto, "Servicios y reparaciones (1):");
    contieneLinea(texto, "- 14 nov 2026 · Cambio de aceite y Filtro de aceite · 44,000 km · $57.00");
    contieneLinea(texto, "Total en servicios y reparaciones: $57.00");
  });
});

test("recordatorios: estado y lo que falta; carro sin recordatorios", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "recordatorios", { carro: "uno" }));
    contieneLinea(texto, "Recordatorios de Corolla QA:");
    contieneLinea(texto, "- Cambio de aceite: pendiente, faltan ≈ 3,980 km (estimado)");

    const vacio = textoDe(await llamar(cliente, "recordatorios", { carro: "dos" }));
    contieneLinea(vacio, "Moto QA no tiene recordatorios activos.");
  });
});

test("precios_anteriores: último precio por trabajo, filtro por trabajo y trabajo sin precio", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const texto = textoDe(await llamar(cliente, "precios_anteriores", { carro: "uno" }));
    enOrden(texto, [
      "Últimos precios en Corolla QA:",
      "- cambio de aceite: $45.00 el 2026-11-14 (servicio completo: $57.00)",
      "- filtro de aceite: $12.00 el 2026-11-14 (servicio completo: $57.00)",
    ]);

    const filtro = textoDe(await llamar(cliente, "precios_anteriores", { carro: "uno", trabajo: "Filtro" }));
    assert.deepEqual(registros(filtro), ["- filtro de aceite: $12.00 el 2026-11-14 (servicio completo: $57.00)"]);

    const sinPrecio = textoDe(await llamar(cliente, "precios_anteriores", { carro: "uno", trabajo: "llantas" }));
    contieneLinea(sinPrecio, "No hay precios anotados para «llantas» en Corolla QA.");
  });
});

test("carro inexistente: error recuperable con la lista de carros", async () => {
  await conCliente(await garajeDePrueba(), async (cliente) => {
    const r = await llamar(cliente, "resumen_del_carro", { carro: "Civic" });
    assert.equal(r.isError, true);
    assert.equal(textoDe(r), "No encontré el carro «Civic». Carros en la copia: Corolla QA, Moto QA.");
  });
});

test("solo lectura: los conteos y las tablas no cambian al llamar a las 6 herramientas", async () => {
  const garaje = await garajeDePrueba();
  const conteosAntes = await conteosActuales(garaje.db);
  const tablasAntes = (await datosParaCopia(garaje.db)).tablas;
  await conCliente(garaje, async (cliente) => {
    for (const [name, args] of LLAMADAS) await llamar(cliente, name, args);
  });
  assert.deepEqual(await conteosActuales(garaje.db), conteosAntes);
  assert.deepEqual((await datosParaCopia(garaje.db)).tablas, tablasAntes);
});

test("solo lectura por el motor: después de cargar la copia, la base rechaza escrituras", async () => {
  const garaje = await garajeDePrueba();
  await assert.rejects(garaje.db.runAsync("DELETE FROM carros"), /readonly/);
  assert.equal((await leerCarros(garaje.db)).length, 2);
});

test("copia ajena: cargarGaraje rechaza un ZIP que no es de Garage Spaceboard", async () => {
  await assert.rejects(cargarGaraje(zipSync({ "otro.txt": strToU8("hola") })));
});

test("copia ajena: datos.json de otra app da el mensaje «ajena»", async () => {
  await assert.rejects(cargarGaraje(zipDe({ formato: "otra-app" })), {
    message: "Este archivo no es una copia de Garage Spaceboard.",
  });
});

test("copia de versión nueva: da el mensaje «nueva»", async () => {
  const datos = await datosDePrueba();
  await assert.rejects(cargarGaraje(zipDe({ ...datos, version: 99 })), {
    message: "Esta copia viene de una versión más nueva. Actualiza la app y vuelve a intentar.",
  });
});

test("copia con foto: carga bien, la foto no estorba y las herramientas responden", async () => {
  const foto = "d9704334-9c58-4e59-a35a-713dcabb85d9.jpg";
  const datos = await datosDePrueba({ extra: `UPDATE carros SET foto = '${foto}' WHERE id = 'uno';` });
  const garaje = await cargarGaraje(zipSync({ "datos.json": strToU8(JSON.stringify(datos)), [`fotos/${foto}`]: strToU8("foto ficticia de prueba") }));
  await conCliente(garaje, async (cliente) => {
    contieneLinea(textoDe(await llamar(cliente, "listar_carros")), "2 carros en la copia:");
    for (const [name, args] of LLAMADAS) {
      const r = await llamar(cliente, name, args);
      assert.notEqual(r.isError, true, `${name} devolvió error: ${textoDe(r)}`);
      assert.match(textoDe(r), PIE, `${name} no termina con la fecha de referencia`);
    }
  });
});

test("proceso real: StdioClientTransport arranca el servidor con un ZIP y lista las 6 herramientas", async () => {
  const carpeta = await mkdtemp(join(tmpdir(), "garaje-mcp-"));
  let cliente: Client | undefined;
  try {
    const ruta = join(carpeta, "Garage Spaceboard 2026-12-14.zip");
    await writeFile(ruta, zipDe(await datosDePrueba()));
    const movil = fileURLToPath(new URL("..", import.meta.url));
    cliente = new Client({ name: "prueba", version: "1.0.0" });
    await cliente.connect(new StdioClientTransport({
      command: process.execPath,
      args: ["--disable-warning=ExperimentalWarning", "mcp/garaje-mcp.mts", ruta],
      cwd: movil,
    }));
    const { tools } = await cliente.listTools();
    assert.deepEqual(tools.map((herramienta) => herramienta.name).sort(), [...HERRAMIENTAS].sort());
    const r = await cliente.callTool({ name: "listar_carros", arguments: {} });
    contieneLinea(textoDe(r), "2 carros en la copia:");
  } finally {
    await cliente?.close();
    await rm(carpeta, { recursive: true, force: true });
  }
});
