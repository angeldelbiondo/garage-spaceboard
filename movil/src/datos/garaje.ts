import type { SQLiteDatabase } from "expo-sqlite";

/*
 * Modelo de datos de la versión 1 (decidido el 14 de noviembre de 2026, PLAN-INICIO.md).
 *
 * Todo vive en el teléfono. Una sola línea de tiempo por carro: `eventos` reúne mantenimiento,
 * reparación, combustible, lectura de odómetro, falla y nota, para que Garaje, IA y la exportación
 * lean una sola tabla. `items` guarda los trabajos de un mantenimiento o las piezas de una reparación.
 *
 * Se guardan hechos, no resultados. Se calculan al leer:
 * - Odómetro actual: la lectura más alta de `eventos`, más los km de viajes posteriores.
 * - Consumo medido: tramos entre dos cargas con `tanque_lleno = 1`. La versión confirmada se guarda como `referencia_consumo_id`.
 * - Precio por litro: costo_centavos / litros.
 * - Próximo aviso: `proximoAviso`, con la última vez que un evento cumplió el recordatorio.
 *
 * Reglas para quien construya encima:
 * - Dinero en centavos enteros. Fechas del evento en 'AAAA-MM-DD' local; marcas de creación en ms.
 * - Un evento con `recordatorio_id` cumple ese recordatorio: no se actualiza el recordatorio a mano.
 *   El recordatorio debe ser del mismo carro (se valida en la app).
 * - Las fotos son archivos en el teléfono; `fotos.archivo` es el nombre relativo. Al borrar un carro o
 *   un evento, la base borra las filas en cascada y la app debe borrar los archivos.
 */

const fecha = (columna: string) => `${columna} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`;
const texto = (columna: string, maximo: number) => `length(trim(${columna})) BETWEEN 1 AND ${maximo}`;

const version2 = `
  CREATE TABLE carros (
    id TEXT PRIMARY KEY NOT NULL,
    apodo TEXT NOT NULL CHECK (${texto("apodo", 40)}),
    marca TEXT,
    modelo TEXT,
    anio INTEGER CHECK (anio BETWEEN 1900 AND 2100),
    motor TEXT,
    combustible TEXT NOT NULL DEFAULT 'gasolina'
      CHECK (combustible IN ('gasolina', 'diesel', 'hibrido', 'electrico')),
    km_litro_estimado REAL CHECK (km_litro_estimado > 0),
    foto TEXT,
    creado_ms INTEGER NOT NULL
  );

  -- Periódico si tiene cada_dias o cada_km (fecha y desde_km son el punto de partida).
  -- Único si no tiene intervalo: vence en fecha.
  CREATE TABLE recordatorios (
    id TEXT PRIMARY KEY NOT NULL,
    carro_id TEXT NOT NULL REFERENCES carros(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL CHECK (${texto("titulo", 60)}),
    cada_dias INTEGER CHECK (cada_dias > 0),
    cada_km INTEGER CHECK (cada_km > 0),
    fecha TEXT NOT NULL CHECK (${fecha("fecha")}),
    desde_km INTEGER CHECK (desde_km >= 0),
    activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
    creado_ms INTEGER NOT NULL,
    CHECK (cada_km IS NULL OR desde_km IS NOT NULL)
  );

  CREATE TABLE eventos (
    id TEXT PRIMARY KEY NOT NULL,
    carro_id TEXT NOT NULL REFERENCES carros(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL
      CHECK (tipo IN ('mantenimiento', 'reparacion', 'combustible', 'odometro', 'falla', 'nota')),
    fecha TEXT NOT NULL CHECK (${fecha("fecha")}),
    odometro_km INTEGER CHECK (odometro_km >= 0),
    costo_centavos INTEGER CHECK (costo_centavos >= 0),
    titulo TEXT CHECK (titulo IS NULL OR ${texto("titulo", 80)}),
    notas TEXT,
    litros REAL CHECK (litros > 0),
    tanque_lleno INTEGER CHECK (tanque_lleno IN (0, 1)),
    recordatorio_id TEXT REFERENCES recordatorios(id) ON DELETE SET NULL,
    creado_ms INTEGER NOT NULL,
    CHECK (tipo = 'combustible' OR (litros IS NULL AND tanque_lleno IS NULL)),
    CHECK (tipo <> 'odometro' OR odometro_km IS NOT NULL)
  );
  CREATE INDEX eventos_por_carro ON eventos (carro_id, fecha DESC, creado_ms DESC);
  CREATE INDEX eventos_por_recordatorio ON eventos (recordatorio_id, fecha DESC);

  CREATE TABLE items (
    id TEXT PRIMARY KEY NOT NULL,
    evento_id TEXT NOT NULL REFERENCES eventos(id) ON DELETE CASCADE,
    descripcion TEXT NOT NULL CHECK (${texto("descripcion", 80)}),
    costo_centavos INTEGER CHECK (costo_centavos >= 0)
  );

  CREATE TABLE fotos (
    id TEXT PRIMARY KEY NOT NULL,
    evento_id TEXT NOT NULL REFERENCES eventos(id) ON DELETE CASCADE,
    archivo TEXT NOT NULL,
    creado_ms INTEGER NOT NULL
  );

  -- Conversación del expediente con la IA. Fallas y notas viven en eventos.
  CREATE TABLE mensajes_ia (
    id TEXT PRIMARY KEY NOT NULL,
    carro_id TEXT NOT NULL REFERENCES carros(id) ON DELETE CASCADE,
    rol TEXT NOT NULL CHECK (rol IN ('persona', 'asistente')),
    texto TEXT NOT NULL,
    creado_ms INTEGER NOT NULL
  );

  -- Viajes de la versión 1 quedan sin carro hasta que la persona los asigne.
  ALTER TABLE viajes ADD COLUMN carro_id TEXT REFERENCES carros(id) ON DELETE CASCADE;
  CREATE INDEX viajes_por_carro ON viajes (carro_id, inicio_ms DESC);
`;

const migraciones = [
  `CREATE TABLE IF NOT EXISTS viajes (
     id TEXT PRIMARY KEY NOT NULL,
     inicio_ms INTEGER NOT NULL,
     resumen TEXT NOT NULL
   );`,
  version2,
  // Listas congeladas: una migración aplicada no cambia aunque cambien las listas vivas.
  // Para ampliarlas, agrega una migración que recree la tabla (lo exige la prueba H05 de pruebas/garaje.test.mts).
  `ALTER TABLE carros ADD COLUMN color TEXT NOT NULL DEFAULT 'plata'
     CHECK (color IN ('blanco','negro','plata','gris','rojo','azul','verde','amarillo','naranja','vino','beige'));
   ALTER TABLE carros ADD COLUMN carroceria TEXT
     CHECK (carroceria IS NULL OR carroceria IN ('sedan','suv','hatchback','pickup','coupe','convertible','mpv','familiar'));`,
  `ALTER TABLE carros ADD COLUMN foto_encuadre TEXT
     CHECK (foto_encuadre IS NULL OR json_valid(foto_encuadre));`,
  `ALTER TABLE carros ADD COLUMN transmision TEXT
     CHECK (transmision IS NULL OR transmision IN (
       'manual','manual-1','manual-2','manual-3','manual-4','manual-5','manual-6','manual-7','manual-8','manual-9','manual-10','manual-11','manual-12',
       'automatica','automatica-1','automatica-2','automatica-3','automatica-4','automatica-5','automatica-6','automatica-7','automatica-8','automatica-9','automatica-10','automatica-11','automatica-12',
       'cvt','cvt-1','cvt-2','cvt-3','cvt-4','cvt-5','cvt-6','cvt-7','cvt-8','cvt-9','cvt-10','cvt-11','cvt-12',
       'dct','dct-1','dct-2','dct-3','dct-4','dct-5','dct-6','dct-7','dct-8','dct-9','dct-10','dct-11','dct-12',
       'e-cvt','e-cvt-1','e-cvt-2','e-cvt-3','e-cvt-4','e-cvt-5','e-cvt-6','e-cvt-7','e-cvt-8','e-cvt-9','e-cvt-10','e-cvt-11','e-cvt-12'));
   ALTER TABLE carros ADD COLUMN traccion TEXT
     CHECK (traccion IS NULL OR traccion IN ('delantera','trasera','4x4','awd'));`,
  `CREATE TABLE ajustes (clave TEXT PRIMARY KEY NOT NULL, valor TEXT NOT NULL);`,
  `ALTER TABLE carros ADD COLUMN referencia_consumo_id TEXT
     CHECK (referencia_consumo_id IS NULL OR length(trim(referencia_consumo_id)) BETWEEN 1 AND 120);`,
];

export const esquemaActual = migraciones.length;

export async function iniciarDatos(db: SQLiteDatabase, hasta = esquemaActual) {
  // SQLite apaga las llaves foráneas en cada conexión: sin esto no hay borrado en cascada.
  await db.execAsync("PRAGMA foreign_keys = ON");
  const info = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  if (!info || info.user_version > migraciones.length) throw new Error("Versión de historial incompatible");
  for (let version = info.user_version; version < hasta; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`${migraciones[version]}\nPRAGMA user_version = ${version + 1};`);
    });
  }
}

export type Recordatorio = {
  cadaDias: number | null;
  cadaKm: number | null;
  fecha: string;
  desdeKm: number | null;
};

export type Cumplimiento = { fecha: string; odometroKm: number | null };

/** Próximo vencimiento por fecha y por km. `null` si un recordatorio único ya se cumplió. */
export function proximoAviso(r: Recordatorio, ultimo: Cumplimiento | null) {
  if (r.cadaDias === null && r.cadaKm === null) return ultimo ? null : { fecha: r.fecha, km: null };
  const desdeFecha = ultimo?.fecha ?? r.fecha;
  const desdeKm = ultimo?.odometroKm ?? r.desdeKm;
  const dia = new Date(`${desdeFecha}T00:00:00Z`);
  if (r.cadaDias !== null) dia.setUTCDate(dia.getUTCDate() + r.cadaDias);
  return {
    fecha: r.cadaDias === null ? null : dia.toISOString().slice(0, 10),
    km: r.cadaKm === null || desdeKm === null ? null : desdeKm + r.cadaKm,
  };
}

/** Último registro que cumplió el recordatorio hasta `hoy`: uno con fecha futura todavía no cuenta. */
export async function ultimoCumplimiento(db: SQLiteDatabase, recordatorioId: string, hoy: string) {
  return db.getFirstAsync<Cumplimiento>(
    `SELECT fecha, odometro_km AS odometroKm FROM eventos
     WHERE recordatorio_id = ? AND fecha <= ? ORDER BY fecha DESC, creado_ms DESC LIMIT 1`,
    recordatorioId, hoy
  );
}
