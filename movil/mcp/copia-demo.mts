// Datos ficticios para la demo del curso.
// Arma una copia ZIP de Garage Spaceboard con un carro (Corolla 2019) y unos 7 meses de historia, hasta 2026-12-13.
// Uso: node --disable-warning=ExperimentalWarning mcp/copia-demo.mts "ruta\\Garage Spaceboard demo.zip"
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { strToU8, zipSync } from "fflate";
import { abrirMemoria } from "../pruebas/sqlite.mts";
import { iniciarDatos } from "../src/datos/garaje.ts";
import { datosParaCopia } from "../src/datos/copia.ts";

type Fila = Record<string, string | number | null>;
type Sqlite = ReturnType<typeof abrirMemoria>["sqlite"];

const CARRO = "corolla";

// Fecha de referencia de la historia: 2026-12-13. Creación del carro y primera lectura del tablero.
const carro: Fila = {
  id: CARRO, apodo: "Corolla", marca: "Toyota", modelo: "Corolla", anio: 2019, combustible: "gasolina",
  creado_ms: Date.parse("2026-05-18T12:00:00Z"),
};

const recordatorio: Fila = {
  id: "aceite", carro_id: CARRO, titulo: "Cambio de aceite", cada_dias: null, cada_km: 5000,
  fecha: "2026-05-18", desde_km: 38000, activo: 1, creado_ms: Date.parse("2026-05-18T12:00:00Z"),
};

const evento = (id: string, tipo: string, fecha: string, extra: Fila): Fila => ({
  id, carro_id: CARRO, tipo, fecha, odometro_km: null, costo_centavos: null, titulo: null,
  litros: null, tanque_lleno: null, recordatorio_id: null, creado_ms: Date.parse(`${fecha}T12:00:00Z`), ...extra,
});

// Cargas de combustible cada ~2 semanas. Precio de la demo: $1.10 por litro. tanque_lleno = 1 marca los llenos.
const cargas: [fecha: string, odometro: number, litros: number, costo: number, lleno: 0 | 1][] = [
  ["2026-05-26", 38410, 30.5, 3355, 1],
  ["2026-06-08", 38905, 34.0, 3740, 0],
  ["2026-06-21", 39380, 33.5, 3685, 1],
  ["2026-07-04", 39840, 31.0, 3410, 0],
  ["2026-07-18", 40330, 34.5, 3795, 0],
  ["2026-08-01", 40790, 29.0, 3190, 1],
  ["2026-08-14", 41260, 32.5, 3575, 0],
  ["2026-08-29", 41740, 33.0, 3630, 1],
  ["2026-09-10", 42180, 30.0, 3300, 0],
  ["2026-09-24", 42690, 35.5, 3905, 0],
  ["2026-10-08", 43140, 31.5, 3465, 1],
  ["2026-10-22", 43630, 33.5, 3685, 0],
  ["2026-11-05", 44060, 34.0, 3740, 0],
  ["2026-11-19", 44540, 32.0, 3520, 1],
  ["2026-12-05", 45070, 36.0, 3960, 1],
];

const eventos: Fila[] = [
  evento("km-inicial", "odometro", "2026-05-18", { odometro_km: 38000 }),
  ...cargas.map(([fecha, odometro, litros, costo, lleno], i) =>
    evento(`carga-${String(i + 1).padStart(2, "0")}`, "combustible", fecha,
      { odometro_km: odometro, litros, costo_centavos: costo, tanque_lleno: lleno })),
  // Cumple el recordatorio «aceite»: el próximo aviso sale de 40,520 km + 5,000.
  evento("mant-aceite", "mantenimiento", "2026-07-25", {
    odometro_km: 40520, costo_centavos: 5700, titulo: "Cambio de aceite y filtro de aceite", recordatorio_id: "aceite",
  }),
  evento("mant-llantas", "mantenimiento", "2026-10-03", { odometro_km: 42920, costo_centavos: 1500, titulo: "Rotación de llantas" }),
  evento("rep-frenos", "reparacion", "2026-11-07", { odometro_km: 44180, costo_centavos: 12000, titulo: "Pastillas de freno delanteras" }),
];

const trabajos: Fila[] = [
  { id: "mant-aceite-0", evento_id: "mant-aceite", descripcion: "Cambio de aceite", costo_centavos: 4500 },
  { id: "mant-aceite-1", evento_id: "mant-aceite", descripcion: "Filtro de aceite", costo_centavos: 1200 },
  { id: "mant-llantas-0", evento_id: "mant-llantas", descripcion: "Rotación de llantas", costo_centavos: 1500 },
  { id: "rep-frenos-0", evento_id: "rep-frenos", descripcion: "Pastillas de freno delanteras", costo_centavos: 9500 },
  { id: "rep-frenos-1", evento_id: "rep-frenos", descripcion: "Mano de obra", costo_centavos: 2500 },
];

// Viajes de Rutas confirmados. Los dos últimos son posteriores a la última lectura del tablero (05 dic): suman al kilometraje estimado.
const viajes = [
  { id: "3f0c6a1e-2b7d-4e59-8a1f-6c2d9b4e7a01", nombre: "Ida y vuelta a Coronado", dia: "2026-07-12", metros: 196800, segundos: 9000, maximaKmh: 105 },
  { id: "3f0c6a1e-2b7d-4e59-8a1f-6c2d9b4e7a02", nombre: "Visita a Chorrera", dia: "2026-09-19", metros: 64500, segundos: 4200, maximaKmh: 90 },
  { id: "3f0c6a1e-2b7d-4e59-8a1f-6c2d9b4e7a03", nombre: "Casa a la oficina", dia: "2026-12-08", metros: 18600, segundos: 1500, maximaKmh: 70 },
  { id: "3f0c6a1e-2b7d-4e59-8a1f-6c2d9b4e7a04", nombre: "Súper y regreso", dia: "2026-12-11", metros: 16900, segundos: 1300, maximaKmh: 60 },
].map((v): Fila => ({
  id: v.id,
  inicio_ms: Date.parse(`${v.dia}T13:00:00Z`), // 08:00 en Panamá (UTC−5): el día local queda igual
  resumen: JSON.stringify({
    id: v.id, nombre: v.nombre, inicioMs: Date.parse(`${v.dia}T13:00:00Z`), segundos: v.segundos, metros: v.metros,
    maximaKmh: v.maximaKmh, origen: "gps", parcial: false, kmLitro: null, precioLitro: null,
    contexto: { carroId: CARRO, apodo: "Corolla", combustible: "gasolina", consumo: null, carga: null },
  }),
  carro_id: CARRO,
}));

function insertar(sqlite: Sqlite, tabla: string, filas: Fila[]) {
  for (const fila of filas) {
    const columnas = Object.keys(fila);
    sqlite.prepare(`INSERT INTO ${tabla} (${columnas.join(", ")}) VALUES (${columnas.map(() => "?").join(", ")})`)
      .run(...columnas.map((columna) => fila[columna] ?? null));
  }
}

async function principal() {
  const ruta = process.argv[2];
  if (!ruta) {
    console.error("Falta la ruta de salida: node mcp/copia-demo.mts \"ruta\\Garage Spaceboard demo.zip\"");
    process.exit(1);
  }
  const { db, sqlite } = abrirMemoria();
  await iniciarDatos(db);
  insertar(sqlite, "carros", [carro]);
  insertar(sqlite, "recordatorios", [recordatorio]);
  insertar(sqlite, "eventos", eventos);
  insertar(sqlite, "items", trabajos);
  insertar(sqlite, "viajes", viajes);
  const datos = await datosParaCopia(db);
  await mkdir(dirname(ruta), { recursive: true });
  await writeFile(ruta, zipSync({ "datos.json": strToU8(JSON.stringify(datos)) }));
  console.log(`Copia escrita: ${ruta}`);
  console.log(JSON.stringify(datos.conteos));
}

if (import.meta.main) await principal();
