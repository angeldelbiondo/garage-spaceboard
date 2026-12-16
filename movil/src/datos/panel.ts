import { hoyLocal, sumarDias, type Aviso, type Carro, type Evento } from "./bitacora.ts";
import { referenciaDe } from "./consumo.ts";
import type { ReferenciaConsumo } from "./consumo-referencias.ts";
import { proximoAviso } from "./garaje.ts";

/** Lectura real más alta hasta hoy. Nunca incluye viajes: para eso está `kmEstimado`. */
export function kmActual(eventos: Evento[], hoy = hoyLocal()) {
  const lecturas = eventos.filter((e) => e.fecha <= hoy && e.odometro !== null).map((e) => e.odometro!);
  return lecturas.length ? Math.max(...lecturas) : null;
}

/**
 * Lectura real más alta (si empatan, la más reciente) más los km de los viajes del carro posteriores a su día.
 * Los del mismo día se excluyen: no sabemos si fueron antes o después de leer el tablero. Es un estimado, nunca una lectura.
 */
export function kmEstimado(eventos: Evento[], recorridos: { fecha: string; metros: number | null }[], hoy = hoyLocal()) {
  const km = kmActual(eventos, hoy);
  const lectura = km === null ? null
    : { km, fecha: eventos.filter((e) => e.fecha <= hoy && e.odometro === km).map((e) => e.fecha).sort().at(-1)! };
  const validos = lectura ? recorridos.filter((r) => r.metros !== null && r.fecha > lectura.fecha && r.fecha <= hoy) : [];
  const extraKm = Math.round(validos.reduce((n, r) => n + r.metros!, 0) / 1000);
  const estimado = lectura !== null && extraKm > 0;
  return { lectura, extraKm: estimado ? extraKm : 0, viajes: estimado ? validos.length : 0,
    km: estimado ? lectura.km + extraKm : km, estimado };
}

export function gastoDelMes(eventos: Evento[], hoy = hoyLocal()) {
  const delMes = eventos.filter((e) => e.fecha.startsWith(hoy.slice(0, 7)) && e.fecha <= hoy);
  const montos = delMes.filter((e) => e.costo !== null);
  return {
    centavos: montos.length ? montos.reduce((n, e) => n + e.costo!, 0) : null,
    parcial: delMes.some((e) => ["combustible", "mantenimiento", "reparacion"].includes(e.tipo) && e.costo === null),
    eventos: montos,
  };
}

const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const acotar = (n: number) => Math.max(0, Math.min(1, n));

export type LecturaAnterior = { km: number; fecha: string };
export type RevisionLectura =
  | { tipo: "baja"; anterior: LecturaAnterior }
  | { tipo: "posterior"; siguiente: LecturaAnterior }
  | { tipo: "salto"; anterior: LecturaAnterior; dias: number }
  | null;

/**
 * Revisa una lectura del tablero antes de guardarla, contra las demás lecturas del carro (sin el registro que se edita):
 * - baja: es menor que una lectura de la misma fecha o anterior; se reporta la más reciente que la supera.
 * - posterior: es mayor que una lectura de fecha posterior; se reporta la más cercana en fecha que la supera.
 * - salto: sube más de 2,000 km por día desde la lectura anterior (mínimo 1 día).
 * Devuelve null si es normal o si es la primera.
 */
export function revisarLectura(eventos: Evento[], km: number, fecha: string, excluirId?: string): RevisionLectura {
  const lecturas = eventos.filter((e) => e.id !== excluirId && e.odometro !== null);
  const previas = lecturas.filter((e) => e.fecha <= fecha)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.odometro! - a.odometro!);
  const mayor = previas.find((e) => e.odometro! > km);
  if (mayor) return { tipo: "baja", anterior: { km: mayor.odometro!, fecha: mayor.fecha } };
  const menor = lecturas.filter((e) => e.fecha > fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || b.odometro! - a.odometro!)
    .find((e) => e.odometro! < km);
  if (menor) return { tipo: "posterior", siguiente: { km: menor.odometro!, fecha: menor.fecha } };
  if (!previas.length) return null;
  const anterior = previas[0];
  const dias = Math.max(1, diasEntre(anterior.fecha, fecha));
  return km - anterior.odometro! > 2000 * dias
    ? { tipo: "salto", anterior: { km: anterior.odometro!, fecha: anterior.fecha }, dias }
    : null;
}

/** Un registro con km se guarda si no hay lectura sospechosa o la persona ya la confirmó; si no, queda en revisión. */
export function decidirGuardado(revision: RevisionLectura, confirmada: boolean): "guardar" | "revisar" {
  return revision && !confirmada ? "revisar" : "guardar";
}

export function vencimientos(avisos: Aviso[], eventos: Evento[], hoy = hoyLocal(), km = kmActual(eventos, hoy)) {
  return avisos.flatMap((aviso) => {
    // leerEventos ya entrega el orden; también funciona con fixtures sin ordenar.
    const ultimo = eventos.filter((e) => e.recordatorioId === aviso.id && e.fecha <= hoy)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    const vence = proximoAviso(aviso, ultimo ? { fecha: ultimo.fecha, odometroKm: ultimo.odometro } : null);
    if (!vence) return [];
    const faltanKm = vence.km !== null && km !== null ? vence.km - km : null;
    const faltanDias = vence.fecha ? diasEntre(hoy, vence.fecha) : null;
    const progresoKm = faltanKm !== null && aviso.cadaKm ? acotar(1 - faltanKm / aviso.cadaKm) : null;
    const inicio = ultimo?.fecha ?? aviso.fecha;
    const plazoDias = aviso.cadaDias ?? (vence.fecha ? diasEntre(inicio, vence.fecha) : 0);
    const progresoDias = faltanDias !== null && plazoDias > 0 ? acotar(1 - faltanDias / plazoDias) : null;
    const vencido = (faltanKm !== null && faltanKm <= 0) || (faltanDias !== null && faltanDias <= 0);
    const valores = [progresoKm, progresoDias].filter((n): n is number => n !== null);
    return [{ aviso, vence, faltanKm, faltanDias, vencido, progreso: vencido ? 1 : valores.length ? Math.max(...valores) : null }];
  }).sort((a, b) => Number(b.vencido) - Number(a.vencido)
    || (a.vence.fecha ?? "9999").localeCompare(b.vence.fecha ?? "9999")
    || (a.vence.km ?? Infinity) - (b.vence.km ?? Infinity));
}

export function proximoVencimiento(avisos: Aviso[], eventos: Evento[], hoy = hoyLocal(), km = kmActual(eventos, hoy)) {
  return vencimientos(avisos, eventos, hoy, km)[0] ?? null;
}

const numero = new Intl.NumberFormat("es-PA");

/**
 * Textos del próximo servicio, iguales en Garaje y en la Ficha.
 * `estimado`: el km sale de viajes confirmados, no del tablero. Solo se marca lo que depende de ese km:
 * si también venció por fecha, la fecha es un hecho y queda «Ya toca».
 */
export function textoServicio(proximo: NonNullable<ReturnType<typeof proximoVencimiento>>, estimado: boolean) {
  const porKm = proximo.faltanKm !== null && proximo.faltanKm <= 0;
  const porDias = proximo.faltanDias !== null && proximo.faltanDias <= 0;
  const plazo = [
    proximo.faltanKm !== null ? `${estimado ? "≈ " : ""}${numero.format(Math.max(0, proximo.faltanKm))} km${estimado ? " (estimado)" : ""}` : null,
    proximo.faltanDias !== null ? `${Math.max(0, proximo.faltanDias)} días` : null,
  ].filter(Boolean).join(" o ");
  const estado = !proximo.vencido ? null : porKm && !porDias && estimado ? "Ya toca (estimado)" : "Ya toca";
  return { plazo, estado };
}

function cargasPorDia(eventos: Evento[], carroId: string, hoy: string) {
  const porDia = new Map<string, Evento[]>();
  for (const evento of eventos) {
    if (evento.carroId !== carroId || evento.tipo !== "combustible" || evento.fecha > hoy) continue;
    const dia = porDia.get(evento.fecha) ?? [];
    dia.push(evento);
    porDia.set(evento.fecha, dia);
  }
  return [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, dia]) => {
    dia.sort((a, b) => (a.odometro ?? Infinity) - (b.odometro ?? Infinity));
    const faltanKm = dia.some((carga) => carga.odometro === null);
    // Una carga sin km es inocua en un día intermedio, pero podría quedar a cualquier lado de un lleno del mismo día.
    const ambiguo = dia.some((carga, indice) => carga.lleno === 1
      && (faltanKm || carga.odometro === dia[indice - 1]?.odometro || carga.odometro === dia[indice + 1]?.odometro));
    return ambiguo ? null : dia;
  });
}

/** Último tramo comprobable de lleno a lleno, con los litros de todas las cargas del tramo. */
export function consumoDelCarro(eventos: Evento[], carro: Carro, hoy = hoyLocal(), catalogo?: readonly ReferenciaConsumo[]) {
  if (carro.combustible === "electrico") return null;
  const cargas = cargasPorDia(eventos, carro.id, hoy).flat();
  let inicio: { fecha: string; km: number } | null = null;
  let litros = 0, ultimoKm = 0;
  let medido: { valor: number; etiqueta: "medido"; desde: string; hasta: string } | null = null;
  for (const carga of cargas) {
    if (!carga) {
      inicio = null;
      continue;
    }
    const lleno = carga.lleno === 1;
    const km = carga.odometro;
    if (inicio) {
      if (carga.litros === null || (km !== null && km < ultimoKm)) {
        inicio = null;
      } else {
        litros += carga.litros;
        ultimoKm = km ?? ultimoKm;
        if (lleno && km !== null && km > inicio.km) {
          medido = { valor: (km - inicio.km) / litros, etiqueta: "medido", desde: inicio.fecha, hasta: carga.fecha };
        }
      }
    }
    if (lleno && km !== null) {
      inicio = { fecha: carga.fecha, km };
      litros = 0;
      ultimoKm = km;
    }
  }
  if (medido) return medido;
  const referencia = referenciaDe(carro, catalogo);
  return referencia ? { valor: 100 / referencia.litrosCienKm, etiqueta: "estimado" as const, referencia } : null;
}

/** Combustible por km: precio por litro de la última carga con monto y litros ÷ km por litro del carro (medido o de referencia). En centavos. */
export function costoPorKm(eventos: Evento[], carro: Carro, hoy = hoyLocal(), catalogo?: readonly ReferenciaConsumo[]) {
  const consumo = consumoDelCarro(eventos, carro, hoy, catalogo);
  const carga = eventos.filter((e) => e.carroId === carro.id && e.tipo === "combustible" && e.fecha <= hoy
    && e.costo !== null && e.litros !== null && e.litros > 0).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  if (!consumo || !carga) return null;
  const precioLitro = carga.costo! / carga.litros!;
  return { centavosKm: precioLitro / consumo.valor, precioLitro, fecha: carga.fecha, etiqueta: consumo.etiqueta };
}

export function grupoFecha(fecha: string, hoy = hoyLocal()) {
  const dia = new Date(`${hoy}T00:00:00Z`).getUTCDay();
  const lunes = sumarDias(hoy, -(dia === 0 ? 6 : dia - 1));
  if (fecha >= lunes && fecha <= hoy) return "Esta semana";
  const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  return `${meses[Number(fecha.slice(5, 7)) - 1]}${fecha.slice(0, 4) === hoy.slice(0, 4) ? "" : ` ${fecha.slice(0, 4)}`}`;
}
