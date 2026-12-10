import { dinero, fechaLegible, hoyLocal, tiposEvento, type Aviso, type Carro, type Evento } from "./bitacora.ts";
import { kmEstimado, proximoVencimiento, textoServicio } from "./panel.ts";

/*
 * Texto de la historia del carro para el mecánico o un comprador (se comparte por WhatsApp o correo).
 * Solo servicios y reparaciones: las cargas y lecturas de km son ruido para quien lo lee.
 * Termina aclarando que son datos del dueño, no una inspección.
 */
export function hojaDeVida(carro: Carro, eventos: Evento[], avisos: Aviso[], recorridos: { fecha: string; metros: number | null }[], hoy = hoyLocal()) {
  const numero = new Intl.NumberFormat("es-PA");
  const odometro = kmEstimado(eventos, recorridos, hoy);
  const proximo = proximoVencimiento(avisos, eventos, hoy, odometro.km);
  const servicio = proximo ? textoServicio(proximo, odometro.estimado) : null;
  const detalle = [[carro.marca, carro.modelo].filter(Boolean).join(" "), carro.anio, carro.motor].filter(Boolean).join(" · ");
  const km = odometro.km === null ? "Sin lectura de kilometraje"
    : odometro.estimado && odometro.lectura
      ? `Kilometraje: ≈ ${numero.format(odometro.km)} km (estimado: última lectura ${numero.format(odometro.lectura.km)} km el ${fechaLegible(odometro.lectura.fecha)} más ${odometro.viajes} ${odometro.viajes === 1 ? "viaje registrado" : "viajes registrados"} en la app)`
      : `Kilometraje: ${numero.format(odometro.km)} km${odometro.lectura ? ` (lectura del ${fechaLegible(odometro.lectura.fecha)})` : ""}`;
  const meta = proximo ? [proximo.vence.km !== null ? `a los ${numero.format(proximo.vence.km)} km` : null,
    proximo.vence.fecha ? `el ${fechaLegible(proximo.vence.fecha)}` : null].filter(Boolean).join(" o ") : "";
  const estado = servicio?.estado === "Ya toca (estimado)" ? "ya toca según el kilometraje estimado" : servicio?.estado ? "ya toca" : null;
  const siguiente = proximo && servicio
    ? `Próximo: ${proximo.aviso.titulo}${meta ? ` ${meta}` : ""} · ${estado ?? (servicio.plazo ? `faltan ${servicio.plazo}` : "sin datos para calcular cuánto falta")}`
    : null;
  const trabajos = eventos.filter((e) => (e.tipo === "mantenimiento" || e.tipo === "reparacion") && e.fecha <= hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const lineas = trabajos.map((e) => "- " + [fechaLegible(e.fecha), e.titulo ?? tiposEvento[e.tipo],
    e.odometro !== null ? `${numero.format(e.odometro)} km` : null, e.costo !== null ? dinero(e.costo) : null].filter(Boolean).join(" · "));
  const conMonto = trabajos.filter((e) => e.costo !== null);
  const total = conMonto.length
    ? `Total anotado: ${dinero(conMonto.reduce((n, e) => n + e.costo!, 0))}${conMonto.length < trabajos.length ? ` (${trabajos.length - conMonto.length} sin monto)` : ""}`
    : null;
  return [
    `Hoja de vida · ${carro.apodo}`, detalle || null, km, siguiente, "",
    trabajos.length ? `Servicios y reparaciones (${trabajos.length}):` : "Todavía no hay servicios ni reparaciones anotados.",
    ...lineas, total, "",
    `Generada el ${fechaLegible(hoy)} con los datos que anotó su dueño en Garage Spaceboard. No es una inspección.`,
  ].filter((linea) => linea !== null).join("\n");
}
