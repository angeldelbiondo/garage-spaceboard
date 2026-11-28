import type { Carro } from "./bitacora.ts";
import { referenciasConsumo, type ReferenciaConsumo } from "./consumo-referencias.ts";
import { leerMotor } from "./vehiculos.ts";

type Identidad = Pick<Carro, "marca" | "modelo" | "anio" | "combustible" | "motor" | "transmision" | "traccion" | "carroceria">;
const normalizar = (texto: string | null) => texto?.trim().toLowerCase();
const datosTecnicos = ["motor", "transmision", "traccion", "carroceria"] as const;
const normalizarMotor = (motor: string | null) => {
  const { litros, turbo } = leerMotor(motor);
  return litros === null ? normalizar(motor) : `${litros} L${turbo ? " turbo" : ""}`;
};

export function identidadConsumo(carro: Identidad) {
  return JSON.stringify([normalizar(carro.marca), normalizar(carro.modelo), carro.anio, carro.combustible,
    normalizarMotor(carro.motor), carro.transmision, carro.traccion, carro.carroceria]);
}

export function versionesDe(carro: Identidad, catalogo: readonly ReferenciaConsumo[] = referenciasConsumo) {
  const { litros } = leerMotor(carro.motor);
  return catalogo.filter((fila) => fila.anio === carro.anio && fila.combustible === carro.combustible
    && normalizar(fila.marca) === normalizar(carro.marca) && normalizar(fila.modelo) === normalizar(carro.modelo)
    && (litros === null || fila.cilindrada === undefined || litros === fila.cilindrada)
    && datosTecnicos.every((campo) => {
      const actual = carro[campo], publicado = fila[campo];
      if (!actual || !publicado) return true;
      if (campo === "motor") return normalizarMotor(actual) === normalizarMotor(publicado);
      if (campo === "transmision") return actual === publicado || actual.startsWith(`${publicado}-`) || publicado.startsWith(`${actual}-`);
      return actual === publicado;
    }));
}

export function referenciaDe(carro: Identidad & Pick<Carro, "referenciaConsumoId">, catalogo: readonly ReferenciaConsumo[] = referenciasConsumo) {
  return versionesDe(carro, catalogo).find((fila) => fila.id === carro.referenciaConsumoId) ?? null;
}

const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });
export const litrosPorCien = (kmLitro: number) => `${numero.format(100 / kmLitro)} L/100 km`;
export const kilometrosPorLitro = (kmLitro: number) => `${numero.format(kmLitro)} km/L`;
