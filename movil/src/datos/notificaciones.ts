import { fechaLegible, type Aviso, type Evento } from "./bitacora.ts";
import { vencimientos } from "./panel.ts";

/*
 * Avisos locales de la fase 4 (PLAN-INICIO.md) y regla 3 del filtro de hábito honesto (DISENO.md):
 * cada aviso nombra un hecho real del carro y declara su origen (`avisoId`). Sin hecho, no hay aviso.
 * Este módulo solo decide qué decir y qué día; programarlo en el teléfono es otra pieza.
 */
export type Notificacion = {
  /** `${avisoId}:${dia}`: estable, para reprogramar sin duplicar. */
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
    if (faltanKm !== null && vence.km !== null && faltanKm <= anticipoKm) {
      dia = hoy;
      cuerpo = (faltanKm <= 0 ? `Llegó a su meta de ${numero.format(vence.km)} km.`
        : `Faltan ${numero.format(faltanKm)} km para los ${numero.format(vence.km)} km.`)
        + (odometro.estimado ? " Estimado con tus viajes." : "");
    } else if (vence.fecha !== null) {
      dia = vence.fecha < hoy ? hoy : vence.fecha;
      cuerpo = `${vence.fecha < hoy ? "Venció" : "Vence"} el ${fechaLegible(vence.fecha)}.`;
    } else return [];
    return [{ id: `${aviso.id}:${dia}`, carroId: carro.id, avisoId: aviso.id, dia, titulo: `${aviso.titulo} · ${carro.apodo}`, cuerpo }];
  }).sort((a, b) => a.dia.localeCompare(b.dia) || a.id.localeCompare(b.id));
}
