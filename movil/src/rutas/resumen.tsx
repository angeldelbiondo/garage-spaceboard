import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { dinero, fechaLegible } from "../datos/bitacora";
import { kilometrosPorLitro, litrosPorCien } from "../datos/consumo";
import { crearEstilos, Texto, estilos, tonos } from "../visual";
import { estimarCombustible } from "./medicion";
import type { Viaje } from "./datos";

export const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 2 });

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

const precio = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export function Costo({ metros, kmLitro, precioLitro, contexto, parcial, ejemplo, manualHoy }: {
  metros: number | null;
  kmLitro: number | null;
  precioLitro: number | null;
  contexto?: Viaje["contexto"];
  parcial?: boolean;
  ejemplo?: boolean;
  manualHoy?: boolean;
}) {
  const [error, ponerError] = useState(false);
  const estimado = estimarCombustible(metros, kmLitro, precioLitro);
  const fuente = contexto?.consumo;
  const electrico = contexto?.combustible === "electrico";
  return (
    <View style={[estilos.tarjeta, local.costo]}>
      <Texto style={estilos.subtitulo}>{parcial ? "Costo estimado del tramo" : "Costo estimado de combustible"}</Texto>
      {contexto && <Texto>{contexto.apodo}</Texto>}
      {electrico && <Texto style={estilos.nota}>Carro eléctrico. El costo de recarga queda fuera de esta estimación.</Texto>}
      {estimado?.centavos != null && <Texto style={local.cifra}>{dinero(estimado.centavos)}</Texto>}
      {estimado && <Texto>{numero.format(estimado.litros)} L estimados</Texto>}
      {kmLitro !== null && <Texto style={estilos.nota}>{litrosPorCien(kmLitro)} · {kilometrosPorLitro(kmLitro)}</Texto>}
      {fuente?.tipo === "medido" && <Texto style={estilos.nota}>Medido de lleno a lleno · {fechaLegible(fuente.desde)} al {fechaLegible(fuente.hasta)}</Texto>}
      {fuente?.tipo === "referencia" && <>
        <Texto style={estilos.nota}>Referencia confirmada en Garaje · {fuente.anio} · {fuente.version} · {fuente.mercado} · {fuente.ciclo}</Texto>
        <Pressable accessibilityRole="link" onPress={() => {
          ponerError(false);
          void Linking.openURL(fuente.url).catch(() => ponerError(true));
        }}>
          <Texto style={local.enlace}>{fuente.fuente}</Texto>
        </Pressable>
        {error && <Texto accessibilityRole="alert" style={estilos.aviso}>No pudimos abrir la fuente. Vuelve a intentar cuando tengas conexión.</Texto>}
      </>}
      {precioLitro !== null && <Texto style={estilos.nota}>${precio.format(precioLitro)} / L{contexto?.carga ? ` · Carga del ${fechaLegible(contexto.carga.fecha)}` : ""}</Texto>}
      {contexto === null && <Texto style={estilos.nota}>Viaje sin carro asociado.</Texto>}
      {contexto === undefined && !ejemplo && <Texto style={estilos.nota}>{kmLitro !== null || precioLitro !== null
        ? "Datos del viaje original, guardados sin fuente registrada." : "El viaje original quedó guardado sin datos de combustible."}</Texto>}
      {contexto && !electrico && <>
        {(metros === null || !Number.isFinite(metros)) && <Texto style={estilos.nota}>Falta la distancia del viaje.</Texto>}
        {kmLitro === null && <Texto style={estilos.nota}>Falta un tramo medido o una referencia confirmada en Garaje.</Texto>}
        {precioLitro === null && <Texto style={estilos.nota}>{manualHoy
          ? "Falta una carga de este carro con litros y monto disponible al abrir el registro manual."
          : "Falta una carga de este carro con litros y monto anterior al viaje."}</Texto>}
        {contexto.combustible === "hibrido" && <Texto style={estilos.nota}>La estimación cubre el combustible líquido.</Texto>}
      </>}
    </View>
  );
}

const local = crearEstilos(() => ({
  lecturas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metrica: { flexGrow: 1, flexBasis: 87, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 16, backgroundColor: tonos.suave },
  cifra: { fontSize: 22, fontWeight: "900", fontVariant: ["tabular-nums"] },
  enlace: { textDecorationLine: "underline", paddingVertical: 10 },
  costo: { backgroundColor: tonos.suave, borderColor: tonos.suave },
}));
