import { dinero, fechaLegible, hoyLocal, tiposEvento, type Carro, type Evento } from "./bitacora.ts";
import { kmEstimado } from "./panel.ts";

/*
 * Texto de la historia del carro para el mecánico o un comprador (se comparte por WhatsApp o correo).
 * Manda la lectura del tablero; los km de viajes van aparte, como lo que son: un estimado.
 * Solo servicios y reparaciones. Lo pendiente vive en la Ficha: en la hoja, un comprador lo lee como descuido.
 * Termina aclarando que son datos del dueño, no una inspección.
 */
export function hojaDeVida(carro: Carro, eventos: Evento[], recorridos: { fecha: string; metros: number | null }[], hoy = hoyLocal()) {
  const numero = new Intl.NumberFormat("es-PA");
  const odometro = kmEstimado(eventos, recorridos, hoy);
  const detalle = [[carro.marca, carro.modelo].filter(Boolean).join(" "), carro.anio, carro.motor].filter(Boolean).join(" · ");
  const tablero = odometro.lectura
    ? `Kilometraje del tablero: ${numero.format(odometro.lectura.km)} km (${fechaLegible(odometro.lectura.fecha)})`
    : "Sin lectura de kilometraje";
  const viajes = odometro.estimado
    ? `Desde entonces, unos ${numero.format(odometro.extraKm)} km más en ${odometro.viajes} ${odometro.viajes === 1 ? "viaje registrado" : "viajes registrados"} en la app.`
    : null;
  const trabajos = eventos.filter((e) => (e.tipo === "mantenimiento" || e.tipo === "reparacion") && e.fecha <= hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const lineas = trabajos.map((e) => "- " + [fechaLegible(e.fecha), e.titulo ?? tiposEvento[e.tipo],
    e.odometro !== null ? `${numero.format(e.odometro)} km` : null, e.costo !== null ? dinero(e.costo) : null].filter(Boolean).join(" · "));
  const conMonto = trabajos.filter((e) => e.costo !== null);
  const total = conMonto.length
    ? `Total en servicios y reparaciones: ${dinero(conMonto.reduce((n, e) => n + e.costo!, 0))}${conMonto.length < trabajos.length ? ` (${trabajos.length - conMonto.length} sin monto)` : ""}`
    : null;
  return [
    `Hoja de vida · ${carro.apodo}`, detalle || null, tablero, viajes, "",
    trabajos.length ? `Servicios y reparaciones (${trabajos.length}):` : "Todavía no hay servicios ni reparaciones anotados.",
    ...lineas, total, "",
    `Generada el ${fechaLegible(hoy)} con los datos que anotó su dueño en Garage Spaceboard. No es una inspección.`,
  ].filter((linea) => linea !== null).join("\n");
}
