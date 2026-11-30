import type { SQLiteDatabase } from "expo-sqlite";
import { hoyLocal, leerCargasAntes, type Carro, type Evento } from "../datos/bitacora.ts";
import { consumoDelCarro } from "../datos/panel.ts";
import type { Viaje } from "./datos.ts";

type Estimacion = Pick<Viaje, "kmLitro" | "precioLitro"> & { contexto: NonNullable<Viaje["contexto"]> };

export function combustibleDelViaje(carro: Carro, cargas: Evento[], fecha: string): Estimacion {
  const contexto: Estimacion["contexto"] = { carroId: carro.id, apodo: carro.apodo, combustible: carro.combustible, consumo: null, carga: null };
  if (carro.combustible === "electrico") return { contexto, kmLitro: null, precioLitro: null };
  const propias = cargas.filter(e => e.carroId === carro.id && e.tipo === "combustible" && e.fecha <= fecha);
  const consumo = consumoDelCarro(propias, carro, fecha);
  const kmLitro = consumo && consumo.valor >= 0.1 && consumo.valor <= 1000 ? consumo.valor : null;
  if (consumo && kmLitro !== null) {
    contexto.consumo = consumo.etiqueta === "medido"
      ? { tipo: "medido", desde: consumo.desde, hasta: consumo.hasta }
      : { tipo: "referencia", anio: consumo.referencia.anio, version: consumo.referencia.version, mercado: consumo.referencia.mercado,
          ciclo: consumo.referencia.ciclo, fuente: consumo.referencia.fuente, url: consumo.referencia.url };
  }
  for (const carga of propias.sort((a, b) => b.fecha.localeCompare(a.fecha))) {
    if (!carga.costo || !carga.litros) continue;
    const precioLitro = carga.costo / 100 / carga.litros;
    if (precioLitro >= 0.01 && precioLitro <= 1000) {
      contexto.carga = { id: carga.id, fecha: carga.fecha };
      return { contexto, kmLitro, precioLitro };
    }
  }
  return { contexto, kmLitro, precioLitro: null };
}

export async function estimacionAlIniciar(db: SQLiteDatabase, carro: Carro, inicioMs: number, fecha = hoyLocal(new Date(inicioMs)), soloDiasAnteriores = false) {
  const cargas = carro.combustible === "electrico" ? [] : await leerCargasAntes(db, carro.id, fecha, soloDiasAnteriores ? null : inicioMs);
  return combustibleDelViaje(carro, cargas, fecha);
}

export async function capturarEstimaciones(db: SQLiteDatabase, carros: Carro[], inicioMs: number) {
  const entradas = await Promise.all(carros.map(async carro => {
    try {
      return [carro.id, await estimacionAlIniciar(db, carro, inicioMs)] as const;
    } catch {
      return [carro.id, null] as const;
    }
  }));
  return new Map(entradas);
}

export type EstimacionesIniciales = Awaited<ReturnType<typeof capturarEstimaciones>>;
