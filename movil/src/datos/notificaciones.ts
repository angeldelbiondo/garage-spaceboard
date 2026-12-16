import { fechaLegible, type Aviso, type Evento } from "./bitacora.ts";
import { vencimientos } from "./panel.ts";

/*
 * Avisos locales de la fase 4 (PLAN-INICIO.md) y regla 3 del filtro de hábito honesto (DISENO.md):
 * cada aviso nombra un hecho real del carro y declara su origen (`avisoId`). Sin hecho, no hay aviso.
 * Este módulo solo decide qué decir y qué día; programarlo en el teléfono es otra pieza.
 */
export type Notificacion = {
  /** `${avisoId}:km${meta}` o `${avisoId}:${fechaDeVencimiento}`: igual todos los días, para avisar una sola vez por hecho. */
  id: string;
  carroId: string;
  avisoId: string;
  /** AAAA-MM-DD en que se muestra. */
  dia: string;
  titulo: string;
  cuerpo: string;
};

// ponytail: anticipo fijo por km; ajustarlo con lo que digan los probadores de la fase 3.
export const anticipoKm = 500;

/** Frases que ningún aviso puede decir (culpa, urgencia inventada, presión por volver). Se comparan en minúsculas. */
export const frasesProhibidas = ["te extrañamos", "te echamos de menos", "vuelve", "racha", "no te olvides", "última oportunidad", "urgente"];

const numero = new Intl.NumberFormat("es-PA");

export function notificacionesDelCarro(
  carro: { id: string; apodo: string }, avisos: Aviso[], eventos: Evento[], hoy: string,
  odometro: { km: number | null; estimado: boolean },
): Notificacion[] {
  return vencimientos(avisos, eventos, hoy, odometro.km).flatMap(({ aviso, vence, faltanKm }) => {
    let dia: string, cuerpo: string;
    let clave: string;
    if (faltanKm !== null && vence.km !== null && faltanKm <= anticipoKm) {
      dia = hoy;
      clave = `${aviso.id}:km${vence.km}`;
      cuerpo = (faltanKm <= 0 ? `Llegó a su meta de ${numero.format(vence.km)} km.`
        : `Faltan ${numero.format(faltanKm)} km para los ${numero.format(vence.km)} km.`)
        + (odometro.estimado ? " Estimado con tus viajes." : "");
    } else if (vence.fecha !== null) {
      dia = vence.fecha < hoy ? hoy : vence.fecha;
      clave = `${aviso.id}:${vence.fecha}`;
      cuerpo = `${vence.fecha < hoy ? "Venció" : "Vence"} el ${fechaLegible(vence.fecha)}.`;
    } else return [];
    return [{ id: clave, carroId: carro.id, avisoId: aviso.id, dia, titulo: `${aviso.titulo} · ${carro.apodo}`, cuerpo }];
  }).sort((a, b) => a.dia.localeCompare(b.dia) || a.id.localeCompare(b.id));
}

export type AvisoProgramado = { id: string; titulo: string; cuerpo: string; cuando: Date };

/** Lo que quedó programado en el teléfono: el texto con que se programó y su hora en ms. Si la hora ya pasó, ya se entregó. */
export type Programado = { cuerpo: string; cuando: number };

/** Hora de envío: a las `hora` del día del hecho. Si esa hora ya pasó, sale en un minuto y con su texto de hoy (H15). */
function cuandoDe(n: Notificacion, ahora: Date, hora: number): Date {
  const [a, m, d] = n.dia.split("-").map(Number);
  const cuando = new Date(a, m - 1, d, hora);
  return cuando > ahora ? cuando : new Date(ahora.getTime() + 60_000);
}

/**
 * Qué avisos programar en el teléfono y a qué hora. Cada id se avisa una sola vez (`enviados` guarda los ya programados).
 * Hora fija de la mañana; si esa hora ya pasó, el aviso sale en un minuto, nunca mañana con el texto de hoy.
 */
// ponytail: hora fija a las 9:00; hacerla elegible solo si los probadores lo piden.
export function planDeAvisos(notificaciones: Notificacion[], enviados: ReadonlySet<string>, ahora: Date, hora = 9): AvisoProgramado[] {
  return notificaciones.filter((n) => !enviados.has(n.id)).map((n) => ({ id: n.id, titulo: n.titulo, cuerpo: n.cuerpo, cuando: cuandoDe(n, ahora, hora) }));
}

export type PlanSincronizacion = {
  /** Avisos nuevos o con texto nuevo que hay que programar. */
  programar: AvisoProgramado[];
  /** Ids que hay que cancelar antes de programar (si siguen pendientes en el teléfono). */
  cancelar: string[];
  /** Registro a guardar después de aplicar el plan. */
  programadosNuevos: Map<string, Programado>;
};

/**
 * Compara lo programado con lo que debe estar (H01, H02 y H15 de la auditoría):
 * (1) un id que ya no tiene hecho se cancela y sale del registro, así vuelve a programarse si el hecho regresa;
 * (2) si el texto cambió antes de sonar, se cancela y se reprograma con el texto nuevo;
 * (3) un aviso ya entregado (su hora pasó) no se repite.
 */
export function sincronizar(registro: ReadonlyMap<string, Programado>, deseados: Notificacion[], ahora: Date, hora = 9): PlanSincronizacion {
  const programar: AvisoProgramado[] = [];
  const cancelar: string[] = [];
  const programadosNuevos = new Map<string, Programado>();
  const ids = new Set(deseados.map((n) => n.id));
  for (const id of registro.keys()) if (!ids.has(id)) cancelar.push(id);
  for (const n of deseados) {
    const previo = registro.get(n.id);
    if (previo && (previo.cuerpo === n.cuerpo || previo.cuando <= ahora.getTime())) {
      programadosNuevos.set(n.id, previo);
      continue;
    }
    if (previo) cancelar.push(n.id);
    const cuando = cuandoDe(n, ahora, hora);
    programar.push({ id: n.id, titulo: n.titulo, cuerpo: n.cuerpo, cuando });
    programadosNuevos.set(n.id, { cuerpo: n.cuerpo, cuando: cuando.getTime() });
  }
  return { programar, cancelar, programadosNuevos };
}

/** Formato viejo (`avisos-enviados`: solo ids, sin texto ni hora). Se tratan como ya entregados: no se repiten. */
export function migrarEnviados(ids: readonly string[]): Map<string, Programado> {
  return new Map(ids.map((id): [string, Programado] => [id, { cuerpo: "", cuando: 0 }]));
}
