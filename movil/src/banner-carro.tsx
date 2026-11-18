import { useEffect, useId, useState, type ReactNode } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CarroIlustrado } from "./carro-ilustrado";
import { carrocerias } from "./datos/apariencia";
import type { Carro } from "./datos/bitacora";
import { geometriaFoto, leerEncuadre, limitarEncuadre, type Encuadre } from "./datos/encuadre";
import { nombreSugerido } from "./datos/vehiculos";
import { abrirFoto, liberarFoto } from "./fotos";
import { Texto, crearEstilos, estilos, tonos } from "./visual";

const ImagenAnimada = Animated.createAnimatedComponent(Image);

export function alturaBanner(alto: number, escalaTexto = 1) { return Math.max(370, alto * 0.46) + Math.max(0, escalaTexto - 1) * 200; }

export function BannerCarro({ carro, controles, encuadre, origen, editable = false, alCargar }: {
  carro: Carro; controles?: ReactNode; encuadre?: SharedValue<Encuadre>; origen?: string; editable?: boolean; alCargar?: (lista: boolean) => void;
}) {
  const { height, width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const alto = alturaBanner(height, fontScale);
  const id = useId().replaceAll(":", "");
  const [altoIdentidad, medirIdentidad] = useState(175);
  const marcaModelo = nombreSugerido(carro.marca, carro.modelo);
  const pastilla = [carro.anio, carro.carroceria ? carrocerias[carro.carroceria] : null].filter(Boolean).join(" · ");
  return <View testID="banner-carro" style={[local.banner, { minHeight: alto }]}>
    {carro.foto || origen ? <FotoBanner key={`${carro.foto}-${carro.fotoEncuadre}-${origen}`} archivo={carro.foto} origen={origen}
      inicial={leerEncuadre(carro.fotoEncuadre)} encuadre={encuadre} editable={editable} alCargar={alCargar} />
      : <View pointerEvents="none" style={[local.carro, { paddingTop: insets.top + 56 }]}>
        <CarroIlustrado marca={carro.marca} modelo={carro.modelo} carroceria={carro.carroceria} color={carro.color} tamano={Math.min(width - 16, 460)} credito={false} enBanner />
      </View>}
    {!!(carro.foto || origen) && <View testID="velo-foto" pointerEvents="none" style={[local.velo, { height: altoIdentidad + 70 }]}>
      <Svg width="100%" height="100%" aria-hidden><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={tonos.banner.velo} stopOpacity={0} />
        <Stop offset="0.2" stopColor={tonos.banner.velo} stopOpacity={tonos.banner.opacidad} />
        <Stop offset="1" stopColor={tonos.banner.velo} stopOpacity={tonos.banner.opacidad} />
      </LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    </View>}
    <View pointerEvents="none" style={local.identidad} onLayout={(e) => medirIdentidad(e.nativeEvent.layout.height)}>
      {!!pastilla && <View style={local.pastilla}><Texto style={local.rotulo}>{pastilla}</Texto></View>}
      <Texto accessibilityRole="header" style={local.titulo}>{carro.apodo || marcaModelo}</Texto>
      {!!marcaModelo && marcaModelo !== carro.apodo && <Texto style={local.modelo}>{marcaModelo}</Texto>}
    </View>
    {!!controles && <View pointerEvents="box-none" style={[local.controles, { top: insets.top + 12, left: Math.max(20, insets.left), right: Math.max(20, insets.right) }]}>{controles}</View>}
  </View>;
}

function FotoBanner({ archivo, origen, inicial, encuadre, editable, alCargar }: {
  archivo: string | null; origen?: string; inicial: Encuadre; encuadre?: SharedValue<Encuadre>; editable: boolean; alCargar?: (lista: boolean) => void;
}) {
  const propio = useSharedValue(inicial);
  const valor = encuadre ?? propio;
  const inicio = useSharedValue(inicial);
  const escalaInicio = useSharedValue(inicial.escala);
  const [uri, cambiarUri] = useState<string>();
  const [error, marcarError] = useState("");
  const [intento, reintentar] = useState(0);
  const [lista, marcarLista] = useState(false);
  const [caja, medir] = useState({ width: 0, height: 0 });
  const [proporcion, ponerProporcion] = useState(1);
  useEffect(() => {
    let vigente = true, recurso: string | undefined;
    marcarError(""); marcarLista(false); alCargar?.(false);
    const cargar = async () => {
      try {
        const url = origen ?? (archivo ? await abrirFoto(archivo) : "");
        if (!vigente) { if (!origen) liberarFoto(url); return; }
        recurso = origen ? undefined : url;
        cambiarUri(url);
      } catch { if (vigente) marcarError("No pudimos abrir tu foto. Puedes cambiarla desde la ficha."); }
    };
    void cargar();
    return () => { vigente = false; if (recurso) liberarFoto(recurso); };
  }, [archivo, origen, intento, alCargar]);
  const pan = usePanGesture({ enabled: editable && lista, maxPointers: 1,
    onActivate: () => { "worklet"; inicio.value = valor.value; },
    onUpdate: (e) => {
      "worklet";
      const g = geometriaFoto(caja.width, caja.height, proporcion, valor.value.escala);
      valor.value = limitarEncuadre({ escala: valor.value.escala, x: inicio.value.x + (g.x ? e.translationX / g.x : 0), y: inicio.value.y + (g.y ? e.translationY / g.y : 0) });
    },
  });
  const pinch = usePinchGesture({ enabled: editable && lista,
    onActivate: () => { "worklet"; escalaInicio.value = valor.value.escala; },
    onUpdate: (e) => { "worklet"; valor.value = limitarEncuadre({ ...valor.value, escala: escalaInicio.value * e.scale }); },
  });
  const gestos = useSimultaneousGestures(pan, pinch);
  const estilo = useAnimatedStyle(() => {
    const v = limitarEncuadre(valor.value);
    const g = geometriaFoto(caja.width, caja.height, proporcion, v.escala);
    return { width: g.ancho, height: g.alto, left: -g.x + v.x * g.x, top: -g.y + v.y * g.y };
  });
  return <GestureDetector gesture={gestos}>
    <View testID="foto-banner" style={StyleSheet.absoluteFill} onLayout={(e) => medir(e.nativeEvent.layout)}>
      {!!uri && !error && <ImagenAnimada key={intento} source={{ uri }} accessibilityLabel="Tu foto del carro" accessible={!editable}
        contentFit="cover" style={[{ position: "absolute" }, estilo]} onLoad={(e) => { const { width, height } = e.source; ponerProporcion(width / height); marcarLista(true); alCargar?.(true); }}
        onError={() => { marcarError("No pudimos abrir tu foto. Puedes cambiarla desde la ficha."); alCargar?.(false); }} />}
      {(!lista || !!error) && <View style={local.estadoFoto}>
        <Texto accessibilityRole={error ? "alert" : undefined} style={local.modelo}>{error || "Cargando tu foto…"}</Texto>
        {!!error && <Pressable accessibilityRole="button" onPress={() => reintentar((n) => n + 1)} style={{ minHeight: 44, justifyContent: "center" }}><Texto style={local.modelo}>Volver a intentar</Texto></Pressable>}
      </View>}
    </View>
  </GestureDetector>;
}

export const estilosFicha = crearEstilos(() => ({
  redondo: { width: 44, height: 44, borderRadius: 22, backgroundColor: tonos.fondo, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: tonos.linea },
  controlBanner: { backgroundColor: tonos.banner.controlFondo },
  pie: { paddingHorizontal: 20, paddingTop: 12, gap: 12, backgroundColor: tonos.fondo },
}));
const local = crearEstilos(() => ({
  banner: { backgroundColor: tonos.universos.garaje.color, overflow: "hidden" },
  carro: { position: "absolute", top: 0, right: 0, bottom: 100, left: 0, alignItems: "center", justifyContent: "center" },
  controles: { position: "absolute", flexDirection: "row", justifyContent: "space-between" },
  velo: { position: "absolute", bottom: 0, width: "100%", height: 205 },
  identidad: { position: "absolute", bottom: 0, width: "100%", alignItems: "center", paddingHorizontal: 20, paddingBottom: 52, paddingTop: 8, gap: 5 },
  pastilla: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: tonos.fondo },
  rotulo: { fontSize: 13, fontWeight: "800" },
  titulo: { ...estilos.titulo, fontSize: 32, lineHeight: 37, color: tonos.banner.texto, textAlign: "center" },
  modelo: { color: tonos.banner.texto, textAlign: "center", fontSize: 15 },
  estadoFoto: { position: "absolute", top: "30%", alignSelf: "center", maxWidth: "85%", padding: 12, borderRadius: 16, backgroundColor: tonos.banner.velo },
}));
