import { StyleSheet, View } from "react-native";
import { Texto, estilos, tonos } from "../visual";
import { estimarCombustible } from "./medicion";

export const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 2 });
const moneda = new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD" });

export function duracion(segundos: number | null) {
  if (segundos === null) return "—";
  const horas = Math.floor(segundos / 3600);
  const min = Math.floor(segundos % 3600 / 60);
  const seg = String(segundos % 60).padStart(2, "0");
  return horas ? `${horas}:${String(min).padStart(2, "0")}:${seg}` : `${min}:${seg}`;
}

export function Lecturas({ metros, segundos, kmh, etiquetaVelocidad }: {
  metros: number | null;
  segundos: number | null;
  kmh: number | null;
  etiquetaVelocidad: string;
}) {
  return (
    <View style={local.lecturas}>
      <Metrica etiqueta="Distancia" valor={metros === null ? "—" : numero.format(metros / 1000) + " km"} />
      <Metrica etiqueta="Duración" valor={duracion(segundos)} />
      <Metrica etiqueta={etiquetaVelocidad} valor={kmh === null ? "Sin lectura" : numero.format(Math.round(kmh)) + " km/h"} />
    </View>
  );
}

function Metrica({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={local.metrica}>
      <Texto style={estilos.nota}>{etiqueta}</Texto>
      <Texto style={local.cifra}>{valor}</Texto>
    </View>
  );
}

export function Costo({ metros, kmLitro, precioLitro, parcial }: {
  metros: number | null;
  kmLitro: number | null;
  precioLitro: number | null;
  parcial?: boolean;
}) {
  const estimado = estimarCombustible(metros, kmLitro, precioLitro);
  const faltante = metros === null || !Number.isFinite(metros) ? "Falta una distancia válida."
    : kmLitro === null ? "Añade el rendimiento del carro."
      : precioLitro === null ? "Añade el precio por litro." : "";
  return (
    <View style={[estilos.tarjeta, local.costo]}>
      <Texto style={estilos.subtitulo}>{parcial ? "Costo estimado del tramo" : "Costo estimado de combustible"}</Texto>
      {estimado?.centavos != null && <Texto style={local.cifra}>{moneda.format(estimado.centavos / 100)}</Texto>}
      {estimado && <Texto>{numero.format(estimado.litros)} L estimados</Texto>}
      {faltante ? <Texto style={estilos.nota}>{faltante}</Texto>
        : <Texto style={estilos.nota}>{numero.format(kmLitro!)} km/L · {moneda.format(precioLitro!)} por litro</Texto>}
    </View>
  );
}

const local = StyleSheet.create({
  lecturas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metrica: { flexGrow: 1, flexBasis: 87, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 16, backgroundColor: tonos.suave },
  cifra: { fontSize: 22, fontWeight: "900", fontVariant: ["tabular-nums"] },
  costo: { backgroundColor: tonos.suave, borderColor: tonos.suave },
});
