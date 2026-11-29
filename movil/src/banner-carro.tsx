import { useEffect, useId, useState, type ReactNode } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";
import { carrocerias } from "./datos/apariencia";
import { contornosFicha } from "./datos/siluetas-ficha";
import { combustibles, type Carro } from "./datos/bitacora";
import { geometriaFoto, leerEncuadre, limitarEncuadre, type Encuadre } from "./datos/encuadre";
import { nombreSugerido, transmisionTexto, tracciones } from "./datos/vehiculos";
import { fotoModelo } from "./datos/foto-modelo";
import { useFotoReferencia } from "./foto-referencia";
import { TextoFicha as Texto } from "./ficha-ui";
import { abrirFoto, liberarFoto } from "./fotos";
import { crearEstilos, tonos } from "./visual";

const ImagenAnimada = Animated.createAnimatedComponent(Image);

export function BannerCarro({ carro, controles, encuadre, origen, editable = false, alCargar }: {
  carro: Carro; controles?: ReactNode; encuadre?: SharedValue<Encuadre>; origen?: string; editable?: boolean; alCargar?: (lista: boolean) => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const alto = Math.min(244, width * 0.58);
  const id = useId().replaceAll(":", "");
  const referencia = fotoModelo(carro.marca, carro.modelo);
  const imagen = useFotoReferencia(referencia?.archivo, carro.color);
  const fotoPropia = Boolean(carro.foto || origen);
  const marcaModelo = nombreSugerido(carro.marca, carro.modelo);
  const identidad = [carro.anio, carro.carroceria ? carrocerias[carro.carroceria] : null].filter(Boolean).join(" · ");
  const motor = [carro.motor ?? (carro.combustible === "electrico" ? "Eléctrico" : null),
    carro.motor && !carro.motor.toLocaleLowerCase().includes(combustibles[carro.combustible].toLocaleLowerCase()) ? combustibles[carro.combustible].toLocaleLowerCase() : null].filter(Boolean).join(" ");
  const segmentos = [motor, carro.transmision ? transmisionTexto(carro.transmision) : null, carro.traccion ? tracciones[carro.traccion] : null].filter(Boolean);
  const contorno = contornosFicha[carro.carroceria ?? "sedan"];
  return <View testID="banner-carro" style={local.banner}>
    <View style={[local.controles, { paddingTop: insets.top, paddingHorizontal: Math.max(12, insets.left, insets.right) }]}>{controles}</View>
    <View testID="escenario-ficha" style={{ height: alto, marginHorizontal: Math.max(16, insets.left, insets.right), overflow: "hidden" }}>
      {fotoPropia ? <FotoBanner key={`${carro.foto}-${carro.fotoEncuadre}-${origen}`} archivo={carro.foto} origen={origen}
        inicial={leerEncuadre(carro.fotoEncuadre)} encuadre={encuadre} editable={editable} alCargar={alCargar} /> : <>
        <Svg pointerEvents="none" width="100%" height={42} viewBox="0 0 390 42" style={local.sombra} aria-hidden>
          <Defs><RadialGradient id={id}><Stop offset="0" stopColor={tonos.ficha.sombra} stopOpacity={0.2} />
            <Stop offset="1" stopColor={tonos.ficha.sombra} stopOpacity={0} /></RadialGradient></Defs>
          <Ellipse cx={195} cy={21} rx={170} ry={18} fill={`url(#${id})`} />
        </Svg>
        {imagen
          ? <Image testID="foto-referencia" source={imagen.recurso} accessible accessibilityLabel={"Foto de referencia de " + marcaModelo}
              recyclingKey={imagen.archivo} loading="eager" contentFit="contain" style={{ width: "100%", height: "100%" }} onError={imagen.alFallar} />
          : <Svg testID="silueta-ficha" width="100%" height="100%" viewBox="0 0 390 226" accessibilityLabel={`Contorno de referencia: ${carrocerias[carro.carroceria ?? "sedan"]}`} accessibilityRole="image">
            <Path d={contorno}
              fill="none" stroke={tonos.ficha.silueta} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {[91, 299].map((x) => <Circle key={x} cx={x} cy={149} r={16} fill="none" stroke={tonos.ficha.silueta} strokeWidth={2} />)}
          </Svg>}
      </>}
    </View>
    <View style={local.identidad}>
      <Texto accessibilityRole="header" style={local.titulo}>{carro.apodo || marcaModelo}</Texto>
      {!!carro.apodo && !!marcaModelo && marcaModelo !== carro.apodo && <Texto style={local.modelo}>{marcaModelo}</Texto>}
      {!!identidad && <Texto style={local.modelo}>{identidad}</Texto>}
      {!fotoPropia && imagen && <Texto style={local.modelo}>{imagen.rotulo}</Texto>}
      <View testID="detalle-banner" style={local.segmentos}>{segmentos.map((segmento, i) =>
        <Texto testID="segmento-banner" key={i} style={local.modelo}>{segmento}{i < segmentos.length - 1 ? "\u00a0·" : ""}</Texto>)}
      </View>
    </View>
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
  banner: { backgroundColor: tonos.ficha.fondo },
  controles: { minHeight: 44, flexDirection: "row", justifyContent: "space-between" },
  sombra: { position: "absolute", bottom: 4 },
  identidad: { alignItems: "center", paddingHorizontal: 20, paddingBottom: 22, paddingTop: 4, gap: 5 },
  titulo: { fontSize: 23, fontWeight: "600", textAlign: "center" },
  modelo: { color: tonos.ficha.secundario, textAlign: "center", fontSize: 13 },
  segmentos: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 4, rowGap: 3 },
  estadoFoto: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: tonos.ficha.fondo },
}));
