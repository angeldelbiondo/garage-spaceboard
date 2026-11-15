import { useEffect, useId, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { CarroIlustrado } from "./carro-ilustrado";
import { carrocerias, coloresCarro } from "./datos/apariencia";
import { fotoModelo } from "./datos/foto-modelo";
import type { Carro } from "./datos/bitacora";
import { VistaFoto } from "./fotos-ui";
import { useGaraje } from "./garaje-contexto";
import { Boton, crearEstilos, tonos } from "./visual";

export function EscenaCarro({ carro }: { carro: Carro }) {
  const [foto, verFoto] = useState(false);
  const referencia = fotoModelo(carro.marca, carro.modelo);
  const { width } = useWindowDimensions();
  const ancho = Math.min(width - 48, 430);
  const id = useId().replaceAll(":", "");
  const rebote = useRef(new Animated.Value(0)).current;
  const { celebracion, celebrar } = useGaraje();
  useEffect(() => {
    if (celebracion !== carro.id) return;
    let vigente = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reducido) => {
      if (!vigente) return;
      celebrar(null);
      if (reducido) return;
      Animated.sequence([
        Animated.timing(rebote, { toValue: -9, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(rebote, { toValue: 0, speed: 26, bounciness: 5, useNativeDriver: true }),
      ]).start();
    }).catch(() => celebrar(null));
    return () => { vigente = false; };
  }, [carro.id, celebracion, celebrar, rebote]);
  useEffect(() => {
    const cambio = AccessibilityInfo.addEventListener("reduceMotionChanged", (reducido) => { if (reducido) { rebote.stopAnimation(); rebote.setValue(0); } });
    return () => { cambio.remove(); rebote.stopAnimation(); };
  }, [rebote]);
  return <View style={local.escena}>
    {foto && carro.foto ? <VistaFoto archivo={carro.foto} etiqueta={`Foto de ${carro.apodo}`} altura={200} /> : <>
      {!referencia && <View style={local.paisaje}>
        <Svg width="100%" height="100%" viewBox="0 0 480 240" preserveAspectRatio="none" aria-hidden>
          <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={tonos.escena.cielo} /><Stop offset="1" stopColor={tonos.escena.fondo} /></LinearGradient></Defs>
          <Rect width={480} height={240} fill={`url(#${id})`} />
          <Path d="M0 177 Q240 150 480 177 L480 240 L0 240Z" fill={tonos.escena.piso} />
          <Path d="M0 210 L480 210 M88 174 L50 240 M390 174 L430 240" fill="none" stroke={tonos.escena.linea} strokeWidth={2} />
          <Path d="M42 132 L42 44 Q42 32 54 32 L426 32 Q438 32 438 44 L438 132 M65 58 L414 58 M65 82 L414 82" fill="none" stroke={tonos.escena.linea} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
        </Svg>
      </View>}
      <Animated.View testID="carro-en-escena" accessibilityLabel={referencia ? `Referencia de ${carro.marca} ${carro.modelo}, escenario ${coloresCarro[carro.color]}` : `Ilustración ${carro.carroceria ? carrocerias[carro.carroceria] : "de referencia"}, ${coloresCarro[carro.color]}`}
        style={{ alignItems: "center", transform: [{ translateY: rebote }] }}>
        <CarroIlustrado marca={carro.marca} modelo={carro.modelo} carroceria={carro.carroceria} color={carro.color} tamano={ancho} />
      </Animated.View>
    </>}
    {carro.foto && <Boton compacto secundario titulo={foto ? (referencia ? "Ver referencia del modelo" : "Ver ilustración") : "Ver mi foto"} alPulsar={() => verFoto(!foto)} />}
  </View>;
}

export function Anillo({ progreso }: { progreso: number | null }) {
  return <Svg width={48} height={48} viewBox="0 0 48 48" aria-hidden>
    <Circle cx={24} cy={24} r={19} fill="none" stroke={tonos.linea} strokeWidth={5} />
    {progreso !== null && <G transform="rotate(-90 24 24)"><Circle cx={24} cy={24} r={19} fill="none" stroke={tonos.universos.recordatorios.tinta}
      strokeWidth={5} strokeLinecap="round" strokeDasharray={`${119.38 * progreso} 119.38`} /></G>}
    <Path d={progreso === 1 ? "M18 24 L22 28 L30 20" : "M24 16 L24 24 L29 27"} stroke={tonos.universos.recordatorios.tinta} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>;
}

export function AccionIlustrada({ tipo, tamano = 64 }: { tipo: "combustible" | "odometro" | "mantenimiento"; tamano?: number }) {
  const u = tonos.universos[tipo === "mantenimiento" ? "garaje" : "rutas"];
  return <Svg width={tamano} height={tamano} viewBox="0 0 72 72" aria-hidden>
    <Ellipse cx={36} cy={63} rx={29} ry={5} fill={u.tinta} opacity={0.12} />
    {tipo === "combustible" ? <G stroke={u.tinta} strokeWidth={3} strokeLinejoin="round">
      <Rect x={15} y={9} width={32} height={52} rx={8} fill={u.suave} />
      <Rect x={22} y={17} width={18} height={17} rx={4} fill={tonos.fondo} />
      <Path d="M47 28 Q59 28 59 40 L59 48 Q59 57 53 54 L53 23 L49 18" fill="none" strokeLinecap="round" />
      <Path d="M23 44 L39 44 M13 62 L49 62" strokeLinecap="round" />
    </G> : tipo === "odometro" ? <G stroke={u.tinta} strokeWidth={3} strokeLinecap="round">
      <Path d="M9 48 A27 27 0 1 1 63 48 L59 56 L13 56Z" fill={u.suave} strokeLinejoin="round" />
      <Path d="M18 37 L23 39 M24 24 L27 29 M36 20 L36 26 M49 25 L46 30 M55 37 L51 39 M36 45 L49 33" />
      <Circle cx={36} cy={45} r={4} fill={u.tinta} />
    </G> : <G stroke={u.tinta} strokeWidth={3} strokeLinejoin="round">
      <Rect x={12} y={29} width={48} height={31} rx={9} fill={u.suave} />
      <Path d="M25 29 L25 20 Q25 15 30 15 L42 15 Q47 15 47 20 L47 29 M12 40 L60 40" fill="none" />
      <Rect x={30} y={35} width={12} height={12} rx={3} fill={tonos.fondo} />
    </G>}
  </Svg>;
}

const local = crearEstilos(() => ({
  escena: { minHeight: 185, justifyContent: "flex-end", paddingTop: 20, paddingBottom: 8, overflow: "hidden" },
  paisaje: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
}));

