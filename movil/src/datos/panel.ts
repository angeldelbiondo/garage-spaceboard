import { hoyLocal, sumarDias, type Aviso, type Carro, type Evento } from "./bitacora.ts";
import { referenciaDe } from "./consumo.ts";
import type { ReferenciaConsumo } from "./consumo-referencias.ts";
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

export function grupoFecha(fecha: string, hoy = hoyLocal()) {
  const dia = new Date(`${hoy}T00:00:00Z`).getUTCDay();
  const lunes = sumarDias(hoy, -(dia === 0 ? 6 : dia - 1));
  if (fecha >= lunes && fecha <= hoy) return "Esta semana";
  const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  return `${meses[Number(fecha.slice(5, 7)) - 1]}${fecha.slice(0, 4) === hoy.slice(0, 4) ? "" : ` ${fecha.slice(0, 4)}`}`;
}
