import { useRouter } from "expo-router";
import { Fuel, Gauge, Wrench, TriangleAlert, StickyNote } from "lucide-react-native";
import { View } from "react-native";
import { dinero, fechaLegible, tiposEvento, type Evento } from "./datos/bitacora";
import { Fila } from "./garaje-ui";
import { FilaFicha, IconoFicha } from "./ficha-ui";
import { crearEstilos, tonos, universoDe } from "./visual";

const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });
const iconos = { combustible: Fuel, odometro: Gauge, mantenimiento: Wrench, reparacion: Wrench, falla: TriangleAlert, nota: StickyNote };
const simbolos = { combustible: "fuelpump", odometro: "gauge.with.dots.needle.50percent", mantenimiento: "wrench", reparacion: "wrench", falla: "exclamationmark.triangle", nota: "note.text" } as const;

export function EventoFila({ evento, sobrio = false }: { evento: Evento; sobrio?: boolean }) {
  const router = useRouter();
  const Icono = iconos[evento.tipo];
  const u = tonos.universos[universoDe[evento.tipo]];
  const abrir = () => router.push({ pathname: "/evento", params: { id: evento.id, carroId: evento.carroId } });
  if (sobrio) return <FilaFicha titulo={evento.titulo ?? tiposEvento[evento.tipo]}
    detalle={[evento.titulo ? tiposEvento[evento.tipo] : null, fechaLegible(evento.fecha), evento.odometro === null ? null : `${numero.format(evento.odometro)}\u00a0km`].filter(Boolean).join(" · ")}
    valor={evento.costo === null ? undefined : dinero(evento.costo)} abrir={abrir}
    icono={<IconoFicha nombre={simbolos[evento.tipo]}
      respaldo={Icono} color={u.tinta} size={18} />} />;
  return <View style={local.fila}>
    <View style={[local.icono, { borderColor: tonos.linea }]}><Icono color={u.tinta} size={23} /></View>
    <View style={{ flex: 1 }}><Fila titulo={evento.titulo ?? tiposEvento[evento.tipo]}
      detalle={[evento.titulo ? tiposEvento[evento.tipo] : null, fechaLegible(evento.fecha), evento.odometro === null ? null : numero.format(evento.odometro) + "\u00a0km", evento.costo === null ? null : dinero(evento.costo)].filter(Boolean).join(" · ")}
      abrir={abrir} /></View>
  </View>;
}
const local = crearEstilos(() => ({
  fila: { flexDirection: "row", alignItems: "center", gap: 10 },
  icono: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
}));
