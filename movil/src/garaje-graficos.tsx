import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, useWindowDimensions } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { CarroIlustrado } from "./carro-ilustrado";
import { carrocerias, coloresCarro } from "./datos/apariencia";
import { fotoModelo } from "./datos/foto-modelo";
import { contornosFicha } from "./datos/siluetas-ficha";
import type { Carro } from "./datos/bitacora";
import { VistaFoto } from "./fotos-ui";
import { useGaraje } from "./garaje-contexto";
import { crearEstilos, tonos } from "./visual";

/** Contorno grafito de la Ficha: lo que se ve cuando no hay foto (look adulto, sin dibujos). */
export function SiluetaCarro({ carroceria, ancho }: { carroceria: Carro["carroceria"]; ancho: number }) {
  return <Svg width={ancho} height={ancho * 226 / 390} viewBox="0 0 390 226" aria-hidden>
    <Path d={contornosFicha[carroceria ?? "sedan"]} fill="none" stroke={tonos.ficha.silueta} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    {[91, 299].map((x) => <Circle key={x} cx={x} cy={149} r={16} fill="none" stroke={tonos.ficha.silueta} strokeWidth={2} />)}
  </Svg>;
}

export function EscenaCarro({ carro }: { carro: Carro }) {
  const router = useRouter();
  const [presion] = useState(() => new Animated.Value(1));
  const reducido = useRef(true);
  const referencia = fotoModelo(carro.marca, carro.modelo);
  const { width } = useWindowDimensions();
  const ancho = Math.min(width - 48, 430);

  const [rebote] = useState(() => new Animated.Value(0));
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
    void AccessibilityInfo.isReduceMotionEnabled().then((valor) => { reducido.current = valor; }, () => {});
    const cambio = AccessibilityInfo.addEventListener("reduceMotionChanged", (valor) => { reducido.current = valor; if (valor) { rebote.stopAnimation(); rebote.setValue(0); presion.stopAnimation(); presion.setValue(1); } });
    return () => { cambio.remove(); rebote.stopAnimation(); presion.stopAnimation(); };
  }, [rebote, presion]);
  const animar = (escala: number) => {
    if (reducido.current) return;
    Animated.spring(presion, { toValue: escala, speed: 35, bounciness: 4, useNativeDriver: true }).start();
  };
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ver ficha de ${carro.apodo}`}
    onPressIn={() => animar(0.97)} onPressOut={() => animar(1)}
    onPress={() => {
      if (Platform.OS !== "web") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      router.push({ pathname: "/ficha", params: { carroId: carro.id } });
    }}>
    <Animated.View style={[local.escena, { transform: [{ scale: presion }] }]}>
      {carro.foto ? <VistaFoto archivo={carro.foto} etiqueta={`Foto de ${carro.apodo}`} altura={220} /> :
        <Animated.View testID="carro-en-escena" accessibilityLabel={referencia ? `Referencia de ${carro.marca} ${carro.modelo}` : `Ilustración ${carro.carroceria ? carrocerias[carro.carroceria] : "de referencia"}, ${coloresCarro[carro.color]}`}
          style={{ alignItems: "center", transform: [{ translateY: rebote }] }}>
          {referencia ? <CarroIlustrado marca={carro.marca} modelo={carro.modelo} carroceria={carro.carroceria} color={carro.color} tamano={ancho} />
            // Sin foto del modelo: el contorno grafito de la Ficha, no un dibujo (look adulto).
            : <SiluetaCarro carroceria={carro.carroceria} ancho={ancho} />}
        </Animated.View>}
    </Animated.View>
  </Pressable>;
}

export function Anillo({ progreso }: { progreso: number | null }) {
  return <Svg width={48} height={48} viewBox="0 0 48 48" aria-hidden>
    <Circle cx={24} cy={24} r={19} fill="none" stroke={tonos.linea} strokeWidth={5} />
    {progreso !== null && <G transform="rotate(-90 24 24)"><Circle cx={24} cy={24} r={19} fill="none" stroke={tonos.universos.recordatorios.tinta}
      strokeWidth={5} strokeLinecap="round" strokeDasharray={`${119.38 * progreso} 119.38`} /></G>}
    {/* Lleno = ya toca: «!» de alerta, nunca la palomita de «cumplido». */}
    <Path d={progreso === 1 ? "M24 15 L24 26 M24 32 L24 32.5" : "M24 16 L24 24 L29 27"} stroke={tonos.universos.recordatorios.tinta} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>;
}

const local = crearEstilos(() => ({
  escena: { minHeight: 185, justifyContent: "flex-end", paddingTop: 20, paddingBottom: 8, overflow: "hidden" },
}));

