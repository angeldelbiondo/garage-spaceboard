import { fechaLegible, hoyLocal, type Aviso, type Evento } from "./bitacora.ts";
import { vencimientos } from "./panel.ts";

/*
 * Avisos locales de la fase 4 (PLAN-INICIO.md) y regla 3 del filtro de hábito honesto (DISENO.md):
 * cada aviso nombra un hecho real del carro y declara su origen (`avisoId`). Sin hecho, no hay aviso.
 * Este módulo solo decide qué decir, qué día y a qué hora; programarlo en el teléfono es otra pieza.
 */
export type Notificacion = {
  /** `${avisoId}:km${meta}` o `${avisoId}:${fechaDeVencimiento}`: igual todos los días, para avisar una sola vez por hecho. */
  id: string;
  carroId: string;
  avisoId: string;
  /** AAAA-MM-DD en que sale, ya con el horario silencioso aplicado. */
  dia: string;
  titulo: string;
  cuerpo: string;
};

// ponytail: anticipo fijo por km; ajustarlo con lo que digan los probadores de la fase 3.
export const anticipoKm = 500;

/** Frases que ningún aviso puede decir (culpa, urgencia inventada, presión por volver). Se comparan en minúsculas. */
export const frasesProhibidas = ["te extrañamos", "te echamos de menos", "vuelve", "racha", "no te olvides", "última oportunidad", "urgente"];

// ponytail: hora fija de envío y horario de 09:00 a 21:00; hacerlo elegible solo si los probadores lo piden.
const horaEnvio = 9;
const horaFin = 21;
/** Un aviso entregado se conserva este tiempo aunque su hecho desaparezca: si el hecho vuelve, no se repite. */
const diasConservado = 30;
const msDia = 86_400_000;

const numero = new Intl.NumberFormat("es-PA");

export function notificacionesDelCarro(
  carro: { id: string; apodo: string }, avisos: Aviso[], eventos: Evento[], ahora: Date,
  odometro: { km: number | null; estimado: boolean },
): Notificacion[] {
  const hoy = hoyLocal(ahora);
  return vencimientos(avisos, eventos, hoy, odometro.km).flatMap(({ aviso, vence, faltanKm }) => {
    const titulo = `${aviso.titulo} · ${carro.apodo}`;
    if (faltanKm !== null && vence.km !== null && faltanKm <= anticipoKm) {
      const { dia } = entregaDe(hoy, ahora);
      const cuerpo = (faltanKm <= 0 ? `Llegó a su meta de ${numero.format(vence.km)} km.`
        : `Faltan ${numero.format(faltanKm)} km para los ${numero.format(vence.km)} km.`)
        + (odometro.estimado ? " Estimado con tus viajes." : "");
      return [{ id: `${aviso.id}:km${vence.km}`, carroId: carro.id, avisoId: aviso.id, dia, titulo, cuerpo }];
    }
    const fecha = vence.fecha;
    if (fecha === null) return [];
    // El texto se redacta para el día en que sale: un hecho de hoy que sale mañana ya dice «Venció».
    const { dia } = entregaDe(fecha < hoy ? hoy : fecha, ahora);
    const cuerpo = `${fecha < dia ? "Venció" : "Vence"} el ${fechaLegible(fecha)}.`;
    return [{ id: `${aviso.id}:${fecha}`, carroId: carro.id, avisoId: aviso.id, dia, titulo, cuerpo }];
  }).sort((a, b) => a.dia.localeCompare(b.dia) || a.id.localeCompare(b.id));
}

/**
 * Cuándo y en qué día sale un aviso, con un solo instante `ahora` para todo el cálculo: a las 9:00 del día del hecho;
 * si esa hora ya pasó, en un minuto; si ese minuto cae fuera de 09:00–21:00, a las 9:00 del día siguiente (H15).
 * Antes de las 9:00 el aviso ya sale a las 9:00 por la primera rama, así que 09:00 es el inicio real de la ventana.
 * El día devuelto es con el que se redacta el texto.
 */
export function entregaDe(diaDelHecho: string, ahora: Date): { dia: string; cuando: Date } {
  const [a, m, d] = diaDelHecho.split("-").map(Number);
  const previsto = new Date(a, m - 1, d, horaEnvio);
  if (previsto > ahora) return { dia: diaDelHecho, cuando: previsto };
  const enUnMinuto = new Date(ahora.getTime() + 60_000);
  const hora = enUnMinuto.getHours();
  if (hora >= horaEnvio && hora < horaFin) return { dia: hoyLocal(enUnMinuto), cuando: enUnMinuto };
  const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, horaEnvio);
  return { dia: hoyLocal(manana), cuando: manana };
}

export type AvisoProgramado = { id: string; titulo: string; cuerpo: string; cuando: Date };

/**
 * Lo que quedó programado en el teléfono: el texto con que se programó y su hora en ms. Si la hora ya pasó, ya se entregó.
 * Del formato viejo, `cuerpo` vacío: texto desconocido.
 */
export type Programado = { cuerpo: string; cuando: number };

/**
 * Qué avisos programar en el teléfono y a qué hora, con el mismo criterio de `entregaDe`.
 * Cada id se avisa una sola vez (`enviados` guarda los ya programados).
 */
export function planDeAvisos(notificaciones: Notificacion[], enviados: ReadonlySet<string>, ahora: Date): AvisoProgramado[] {
  return notificaciones.filter((n) => !enviados.has(n.id)).map((n) => ({ id: n.id, titulo: n.titulo, cuerpo: n.cuerpo, cuando: entregaDe(n.dia, ahora).cuando }));
}

export type PlanSincronizacion = {
  /** Avisos nuevos o con texto nuevo que hay que programar. */
  programar: AvisoProgramado[];
  /** Ids que hay que cancelar antes de programar (si siguen pendientes en el teléfono). */
  cancelar: string[];
  /** Registro a guardar después de aplicar el plan. */
  programadosNuevos: Map<string, Programado>;
};

/** Ya sonó: su hora pasó. Del formato viejo (texto desconocido) sonó si ya no está pendiente en el teléfono. */
function yaSono(id: string, previo: Programado, ahora: number, pendientes: ReadonlySet<string>): boolean {
  return previo.cuerpo === "" ? !pendientes.has(id) : previo.cuando <= ahora;
}

/**
 * Compara lo programado con lo que debe estar (H01, H02, H15 y regla 3 de la auditoría). `pendientes` son los ids que el teléfono tiene programados:
 * (1) un id sin hecho: si ya sonó se conserva 30 días (si el hecho vuelve, no se repite); si no, se cancela y sale del registro;
 * (2) un id con hecho que ya sonó no se repite, aunque cambie su texto;
 * (3) un id que sigue pendiente con el mismo texto se deja como está;
 * (4) lo demás se programa; si estaba registrado, antes se cancela (texto cambiado, o hora futura que el teléfono ya no tiene).
 */
export function sincronizar(
  registro: ReadonlyMap<string, Programado>, deseados: Notificacion[], ahora: Date, pendientes: ReadonlySet<string>,
): PlanSincronizacion {
  const t = ahora.getTime();
  const programar: AvisoProgramado[] = [];
  const cancelar: string[] = [];
  const programadosNuevos = new Map<string, Programado>();
  const ids = new Set(deseados.map((n) => n.id));
  for (const [id, previo] of registro) {
    if (ids.has(id)) continue;
    if (yaSono(id, previo, t, pendientes) && t - previo.cuando <= diasConservado * msDia) programadosNuevos.set(id, previo);
    else cancelar.push(id);
  }
  for (const n of deseados) {
    const previo = registro.get(n.id);
    if (previo && (yaSono(n.id, previo, t, pendientes) || (previo.cuerpo === n.cuerpo && pendientes.has(n.id)))) {
      programadosNuevos.set(n.id, previo);
      continue;
    }
    if (previo) cancelar.push(n.id);
    const { cuando } = entregaDe(n.dia, ahora);
    programar.push({ id: n.id, titulo: n.titulo, cuerpo: n.cuerpo, cuando });
    programadosNuevos.set(n.id, { cuerpo: n.cuerpo, cuando: cuando.getTime() });
  }
  return { programar, cancelar, programadosNuevos };
}

/**
 * Formato viejo (`avisos-enviados`: solo ids, sin texto ni hora). Se marcan como entregados en el momento de la migración
 * (la hora real se desconoce) y con texto desconocido: si siguen pendientes en el teléfono, se reprograman.
 */
export function migrarEnviados(ids: readonly string[], ahora: Date): Map<string, Programado> {
  return new Map(ids.map((id): [string, Programado] => [id, { cuerpo: "", cuando: ahora.getTime() }]));
}

/** Lo que el teléfono y el almacén local hacen en una sincronización. Se inyecta para probar la lógica sin Expo. */
export type OperacionesAvisos = {
  /** Ids que el teléfono tiene programados ahora. */
  pendientes: () => Promise<Set<string>>;
  cancelar: (id: string) => Promise<void>;
  programar: (aviso: AvisoProgramado) => Promise<void>;
  leerRegistro: () => Promise<Map<string, Programado>>;
  guardarRegistro: (registro: Map<string, Programado>) => Promise<void>;
};

/**
 * Aplica `sincronizar` en el teléfono. El registro se guarda después de cada programación exitosa: si una falla a mitad,
 * lo ya programado queda registrado y no se reprograma en la siguiente sincronización.
 * Un error al cancelar un id no detiene los demás: ese id sigue pendiente y la siguiente sincronización lo vuelve a cancelar.
 * Un error al programar detiene la sincronización: lo que falta sale en la siguiente.
 * `vigente` dice si esta sincronización sigue siendo la última que empezó: una vencida (la siguiente ya corre) no guarda el registro (R4).
 */
export async function ejecutarSincronizacion(
  ops: OperacionesAvisos, deseados: Notificacion[], ahora: Date, vigente: () => boolean = () => true,
): Promise<void> {
  const pendientes = await ops.pendientes();
  const plan = sincronizar(await ops.leerRegistro(), deseados, ahora, pendientes);
  const ids = new Set(deseados.map((n) => n.id));
  // Se cancela lo que ya no tiene hecho, lo que cambió de texto, lo que se va a reprogramar y lo que el teléfono tiene sin hecho.
  const cancelar = new Set([...plan.cancelar, ...plan.programar.map((a) => a.id), ...[...pendientes].filter((id) => !ids.has(id))]);
  for (const id of cancelar) {
    if (!pendientes.has(id)) continue;
    try {
      await ops.cancelar(id);
    } catch {
      // Sigue con los demás: un id que no se pudo cancelar sigue pendiente y la siguiente sincronización lo intenta otra vez.
    }
  }
  // Un aviso que se va a programar entra al registro solo cuando el teléfono lo confirma.
  const registro = new Map(plan.programadosNuevos);
  for (const aviso of plan.programar) registro.delete(aviso.id);
  if (vigente()) await ops.guardarRegistro(new Map(registro));
  for (const aviso of plan.programar) {
    await ops.programar(aviso);
    registro.set(aviso.id, { cuerpo: aviso.cuerpo, cuando: aviso.cuando.getTime() });
    if (vigente()) await ops.guardarRegistro(new Map(registro));
  }
}
