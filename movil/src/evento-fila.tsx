import { useRouter } from "expo-router";
import { Fuel, Gauge, Wrench, TriangleAlert, StickyNote } from "lucide-react-native";
import { View } from "react-native";
import { dinero, fechaLegible, tiposEvento, type Evento } from "./datos/bitacora";
import { Fila } from "./garaje-ui";
import { crearEstilos, tonos, universoDe } from "./visual";

const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });
const iconos = { combustible: Fuel, odometro: Gauge, mantenimiento: Wrench, reparacion: Wrench, falla: TriangleAlert, nota: StickyNote };

export function EventoFila({ evento }: { evento: Evento }) {
  const router = useRouter();
  const Icono = iconos[evento.tipo];
  const u = tonos.universos[universoDe[evento.tipo]];
  return <View style={local.fila}>
    <View style={[local.icono, { backgroundColor: u.suave }]}><Icono color={u.tinta} size={23} /></View>
    <View style={{ flex: 1 }}><Fila titulo={evento.titulo ?? tiposEvento[evento.tipo]}
      detalle={[evento.titulo ? tiposEvento[evento.tipo] : null, fechaLegible(evento.fecha), evento.odometro === null ? null : numero.format(evento.odometro) + " km", evento.costo === null ? null : dinero(evento.costo)].filter(Boolean).join(" · ")}
      abrir={() => router.push({ pathname: "/evento", params: { id: evento.id, carroId: evento.carroId } })} /></View>
  </View>;
}
const local = crearEstilos(() => ({
  fila: { flexDirection: "row", alignItems: "center", gap: 10 },
  icono: { width: 44, height: 44, borderRadius: 15, alignItems: "center", justifyContent: "center" },
}));
