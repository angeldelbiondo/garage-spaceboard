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

/**
 * Qué avisos programar en el teléfono y a qué hora. Cada id se avisa una sola vez (`enviados` guarda los ya programados).
 * Hora fija de la mañana; si esa hora ya pasó, el aviso sale mañana a la misma hora, no ahora mismo.
 */
// ponytail: hora fija a las 9:00; hacerla elegible solo si los probadores lo piden.
export function planDeAvisos(notificaciones: Notificacion[], enviados: ReadonlySet<string>, ahora: Date, hora = 9): AvisoProgramado[] {
  const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, hora);
  return notificaciones.filter((n) => !enviados.has(n.id)).map((n) => {
    const [a, m, d] = n.dia.split("-").map(Number);
    const cuando = new Date(a, m - 1, d, hora);
    return { id: n.id, titulo: n.titulo, cuerpo: n.cuerpo, cuando: cuando > ahora ? cuando : manana };
  });
}
