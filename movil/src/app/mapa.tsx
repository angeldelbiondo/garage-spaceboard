import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Platform, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, G, Path, Polyline, Text as TextoSvg } from "react-native-svg";
import { hasta, kmDe, resumen, semanaEjemplo, type Punto } from "../datos/mapa";
import { numero } from "../rutas/resumen";
import { Boton, Pantalla, Texto, Universo, crearEstilos, estilos, tonos } from "../visual";

const ANCHO = 340, ALTO = 320;
const [LON0, LON1, LAT0, LAT1] = [-79.565, -79.45, 8.912, 9.028];
const xy = ([lat, lon]: Punto) => [((lon - LON0) / (LON1 - LON0)) * ANCHO, ((LAT1 - lat) / (LAT1 - LAT0)) * ALTO] as const;
const puntosSvg = (p: Punto[]) => p.map((q) => xy(q).join(",")).join(" ");
const trazo = (p: Punto[]) => "M" + p.map((q) => xy(q).join(" ")).join(" L");

const costa: Punto[] = [[8.955, -79.575], [8.945, -79.558], [8.938, -79.548], [8.947, -79.543], [8.949, -79.533], [8.956, -79.532], [8.962, -79.536], [8.972, -79.531], [8.977, -79.523], [8.967, -79.52], [8.971, -79.512], [8.972, -79.505], [8.98, -79.5], [8.986, -79.492], [8.992, -79.482], [9.003, -79.478], [9.004, -79.468], [8.998, -79.46], [9.01, -79.448], [9.018, -79.43]];
const tierra = trazo([...costa, [9.06, -79.43], [9.06, -79.575]]) + " Z";
const calles: Punto[][] = [
  [[8.956, -79.537], [8.973, -79.533], [8.981, -79.52], [8.981, -79.508], [8.989, -79.499], [8.993, -79.486], [9.001, -79.476], [9.004, -79.466], [9.03, -79.45]],
  [[8.985, -79.548], [8.993, -79.535], [9.005, -79.529], [9.03, -79.522]],
  [[8.985, -79.533], [8.995, -79.521], [9.012, -79.513], [9.03, -79.505]],
];
const lugares: [string, Punto][] = [["Albrook", [8.9745, -79.556]], ["Casco Antiguo", [8.953, -79.534]], ["Bella Vista", [8.9845, -79.5265]], ["Costa del Este", [9.0075, -79.4655]], ["Amador", [8.919, -79.537]]];

export default function Mapa() {
  const router = useRouter();
  const sinMovimiento = useReducedMotion();
  const semana = semanaEjemplo;
  const [dibujado, mover] = useState(0); // 0…semana.length: la parte entera es el día que ya se dibujó.
  const avance = sinMovimiento ? semana.length : dibujado;
  const [vuelta, repetir] = useState(0);
  useEffect(() => {
    if (sinMovimiento) return;
    let cuadro = 0;
    const inicio = Date.now();
    const paso = () => {
      const valor = Math.min(semana.length, (Date.now() - inicio) / 1400);
      mover(valor);
      if (valor < semana.length) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [vuelta, sinMovimiento, semana.length]);

  const color = tonos.universos.rutas.color;
  const actual = Math.min(semana.length - 1, Math.floor(avance));
  const listo = avance >= semana.length;
  const total = resumen(semana);
  const punta = xy(hasta(semana[actual].puntos, listo ? 1 : avance - actual).at(-1)!);
  return (
    <Pantalla completa pie={<Boton titulo="Volver a Rutas" secundario alPulsar={() => router.dismissTo("/rutas")} />}>
      <Universo nombre="rutas" titulo="Tu semana en el mapa" />
      <Texto style={estilos.nota}>Ciudad de Panamá · del 7 al 12 dic 2026. Recorridos de ejemplo: la app aún no guarda el trazado GPS.</Texto>
      <View style={local.mapa}>
        <Svg width="100%" height={ALTO} viewBox={`0 0 ${ANCHO} ${ALTO}`} accessibilityLabel={`Mapa de la semana: ${total.viajes} recorridos, ${numero.format(Math.round(total.km))} km`}>
          <Path d={tierra} fill={tonos.linea} fillOpacity={0.7} />
          <Path d={trazo([[8.938, -79.548], [8.928, -79.5425], [8.919, -79.537]])} stroke={tonos.linea} strokeWidth={9} strokeLinecap="round" fill="none" />
          {calles.map((c, i) => <Polyline key={i} points={puntosSvg(c)} stroke={tonos.superficie} strokeWidth={3} fill="none" strokeLinecap="round" />)}
          {lugares.map(([nombre, p]) => { const [x, y] = xy(p); return <G key={nombre}>
            <Circle cx={x} cy={y} r={3.5} fill={tonos.secundario} />
            <TextoSvg x={x + (x > ANCHO - 90 ? -6 : 6)} y={y - 7} textAnchor={x > ANCHO - 90 ? "end" : "start"} fontSize={11} fontFamily={Platform.OS === "web" ? "system-ui" : undefined} fill={tonos.secundario}>{nombre}</TextoSvg>
          </G>; })}
          {semana.slice(0, actual + 1).map((r, i) => (
            <Polyline key={r.dia} points={puntosSvg(i === actual && !listo ? hasta(r.puntos, avance - actual) : r.puntos)} stroke={color}
              strokeWidth={i === actual && !listo ? 5 : 4} strokeOpacity={i === actual && !listo ? 1 : 0.45} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {!listo && <><Circle cx={punta[0]} cy={punta[1]} r={9} fill={color} fillOpacity={0.3} /><Circle cx={punta[0]} cy={punta[1]} r={5} fill={color} stroke={tonos.fondo} strokeWidth={2} /></>}
        </Svg>
      </View>
      {listo ? <>
        <Texto style={estilos.subtitulo}>{total.viajes} recorridos · {numero.format(Math.round(total.km))} km</Texto>
        <Texto style={estilos.bajada}>Tu ruta más repetida: {total.repetida}, {total.veces} veces.</Texto>
        <View style={local.cifras}>
          {([["Al volante", `${Math.floor(total.minutos / 60)} h ${total.minutos % 60} min`], ["Promedio", `${Math.round(total.kmh)} km/h`], ["Combustible", `≈ $${total.costo.toFixed(2)}`]] as const).map(([rotulo, valor]) => (
            <View key={rotulo} style={local.cifra}><Texto style={estilos.nota}>{rotulo}</Texto><Texto style={local.valor}>{valor}</Texto></View>
          ))}
        </View>
        <Texto style={estilos.nota}>Minutos al volante por día</Texto>
        <View style={local.barras} accessibilityLabel={semana.map((r) => `${r.dia}: ${r.minutos} minutos`).join(", ")}>
          {semana.map((r) => (
            <View key={r.dia} style={local.columna}>
              <Texto style={estilos.nota}>{r.minutos}</Texto>
              <View style={{ width: "100%", height: r.minutos * 2, borderRadius: 6, backgroundColor: color }} />
              <Texto style={estilos.nota}>{r.dia}</Texto>
            </View>
          ))}
        </View>
      </> : <Texto style={estilos.subtitulo}>{semana[actual].dia} · {semana[actual].nombre}</Texto>}
      {semana.map((r, i) => (i < avance ? (
        <View key={r.dia} style={local.fila}>
          <Texto style={local.dia}>{r.dia}</Texto>
          <Texto style={{ flex: 1 }}>{r.nombre}</Texto>
          <Texto style={estilos.nota}>{numero.format(Math.round(kmDe(r.puntos) * 10) / 10)} km · {r.minutos} min</Texto>
        </View>
      ) : null))}
      {listo && !sinMovimiento && <Boton titulo="Ver de nuevo" alPulsar={() => { mover(0); repetir(vuelta + 1); }} />}
    </Pantalla>
  );
}

const local = crearEstilos(() => ({
  mapa: { borderWidth: 1, borderColor: tonos.linea, borderRadius: 12, overflow: "hidden" },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36, borderBottomWidth: 1, borderBottomColor: tonos.linea },
  dia: { width: 36, fontWeight: "600" },
  cifras: { flexDirection: "row", gap: 8 },
  cifra: { flex: 1, borderWidth: 1, borderColor: tonos.linea, borderRadius: 12, padding: 10, gap: 2 },
  valor: { fontSize: 18, fontWeight: "600" },
  barras: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  columna: { flex: 1, alignItems: "center", gap: 4 },
}));
