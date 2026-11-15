import { hoyLocal, sumarDias, type Aviso, type Evento } from "./bitacora.ts";
import { proximoAviso } from "./garaje.ts";

/** Lectura real más alta; los viajes aún no se asignan a un carro y no se suman al tablero. */
export function kmActual(eventos: Evento[], hoy = hoyLocal()) {
  const lecturas = eventos.filter((e) => e.fecha <= hoy && e.odometro !== null).map((e) => e.odometro!);
  return lecturas.length ? Math.max(...lecturas) : null;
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

export function proximoVencimiento(avisos: Aviso[], eventos: Evento[], hoy = hoyLocal()) {
  const km = kmActual(eventos, hoy);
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
    || (a.vence.km ?? Infinity) - (b.vence.km ?? Infinity))[0] ?? null;
}

/** Último tramo comprobable de lleno a lleno; una carga sin litros interrumpe la medición. */
export function consumoDelCarro(eventos: Evento[], estimado: number | null, hoy = hoyLocal()) {
  const cargas = eventos.filter((e) => e.tipo === "combustible" && e.fecha <= hoy).slice().reverse()
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  let inicio: Evento | null = null, litros = 0;
  let medido: { valor: number; etiqueta: "medido"; desde: string; hasta: string } | null = null;
  for (const carga of cargas) {
    if (inicio) {
      if (carga.litros === null || (carga.odometro !== null && carga.odometro <= inicio.odometro!)) { inicio = null; litros = 0; }
      else litros += carga.litros;
    }
    if (carga.lleno === 1 && carga.odometro !== null) {
      if (inicio && carga.odometro > inicio.odometro! && litros > 0) {
        medido = { valor: (carga.odometro - inicio.odometro!) / litros, etiqueta: "medido", desde: inicio.fecha, hasta: carga.fecha };
      }
      inicio = carga;
      litros = 0;
    }
  }
  return medido ?? (estimado !== null && estimado > 0 ? { valor: estimado, etiqueta: "estimado" as const, desde: null, hasta: null } : null);
}

export function grupoFecha(fecha: string, hoy = hoyLocal()) {
  const dia = new Date(`${hoy}T00:00:00Z`).getUTCDay();
  const lunes = sumarDias(hoy, -(dia === 0 ? 6 : dia - 1));
  if (fecha >= lunes && fecha <= hoy) return "Esta semana";
  const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  return `${meses[Number(fecha.slice(5, 7)) - 1]}${fecha.slice(0, 4) === hoy.slice(0, 4) ? "" : ` ${fecha.slice(0, 4)}`}`;
}
