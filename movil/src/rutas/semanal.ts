import { sumarDias } from "../datos/bitacora.ts";
import type { Viaje } from "./datos.ts";
import { estimarCombustible } from "./medicion.ts";

// ponytail: Panamá usa UTC−5 todo el año (sin horario de verano); no dependemos de Intl con timeZone en Hermes.
const desfasePanamaMs = 5 * 3_600_000;

export function fechaPanama(instante: number) {
  return new Date(instante - desfasePanamaMs).toISOString().slice(0, 10);
}
export const fechaDeViaje = (viaje: Viaje) => viaje.fechaLocal ?? fechaPanama(viaje.inicioMs);
export const recorridosDe = (viajes: Viaje[]) => viajes.map((v) => ({ fecha: fechaDeViaje(v), metros: v.metros }));

export function lunesDe(fecha: string) {
  const dia = new Date(fecha + "T00:00:00Z").getUTCDay();
  return sumarDias(fecha, -((dia + 6) % 7));
}

export type FiltroCarro = string | null | undefined;

export function correspondeAlCarro(viaje: Viaje, carroId: FiltroCarro) {
  return carroId === undefined || (viaje.contexto?.carroId ?? null) === carroId;
}

export type CoberturaSemanal = { suma: number | null; viajes: number; parciales: number };

function total() {
  return { suma: null, viajes: 0, parciales: 0 } as CoberturaSemanal;
}

function incluir(metrica: CoberturaSemanal, valor: number | null, parcial: boolean) {
  if (valor === null) return;
  const suma = (metrica.suma ?? 0) + valor;
  if (!Number.isFinite(suma)) return;
  metrica.suma = suma;
  metrica.viajes++;
  if (parcial) metrica.parciales++;
}

export function resumenSemanal(viajes: Viaje[]) {
  const metros = total(), tiempo = total(), litros = total(), costo = total();
  let parciales = 0;
  for (const viaje of viajes) {
    if (viaje.parcial) parciales++;
    incluir(metros, viaje.metros, viaje.parcial);
    incluir(tiempo, viaje.segundos, viaje.parcial);
    // Los viajes anteriores pueden tener una cifra manual sin fuente verificable.
    if (!viaje.contexto || viaje.contexto.combustible === "electrico") continue;
    const estimado = estimarCombustible(viaje.metros, viaje.kmLitro, viaje.precioLitro);
    if (!estimado) continue;
    incluir(litros, estimado.litros, viaje.parcial);
    if (estimado.centavos !== null && Number.isSafeInteger(estimado.centavos + (costo.suma ?? 0))) {
      incluir(costo, estimado.centavos, viaje.parcial);
    }
  }
  return { viajes: viajes.length, parciales, metros, tiempo, litros, costo };
}

export type MotivoSinDato = { texto: string; carroId: string | null };

/**
 * Por qué una cifra estimada de la semana quedó sin valor y qué carro conviene completar.
 * Devuelve null si la cifra tiene valor o si la causa ya la explica otra nota (viajes eléctricos).
 */
export type EstimacionActual = { kmLitro: number | null; precioLitro: number | null };

/** `actual`: lo que el carro ya tiene hoy; si ya tiene el dato, no se pide nada (los viajes viejos guardan su foto y no cambian). */
export function motivoSinDato(viajes: Viaje[], cifra: "litros" | "costo", actual?: ReadonlyMap<string, EstimacionActual>): MotivoSinDato | null {
  const semana = resumenSemanal(viajes);
  if (!viajes.length || semana[cifra].suma !== null) return null;
  const conCarro = viajes.filter((v) => v.contexto && v.contexto.combustible !== "electrico");
  if (!conCarro.length) {
    if (viajes.some((v) => v.contexto?.combustible === "electrico")) return null;
    return { texto: "Estos viajes no tienen un carro asociado. Al registrar el próximo, elige el carro y lo estimamos.", carroId: null };
  }
  const carroId = conCarro[0].contexto!.carroId;
  const ya = actual?.get(carroId);
  if (cifra === "litros" || conCarro.every((v) => v.kmLitro === null)) {
    if (ya?.kmLitro != null) return { texto: "Cuando guardaste estos viajes, el carro todavía no tenía consumo conocido. Ya lo tiene: tus próximos viajes se estiman solos.", carroId: null };
    return { texto: "Cuando guardaste estos viajes, el carro no tenía consumo conocido. Con dos cargas de tanque lleno lo medimos y tus próximos viajes ya lo traen.", carroId };
  }
  if (ya?.precioLitro != null) return { texto: "Cuando guardaste estos viajes, faltaba el precio del litro. Ya lo tienes: tus próximos viajes traerán el costo.", carroId: null };
  return { texto: "Falta el precio del litro. Anota una carga con sus litros y tus próximos viajes traerán el costo.", carroId };
}
