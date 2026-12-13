import Svg, { Defs, Ellipse, G, Path, Rect, Circle, RadialGradient, Stop } from "react-native-svg";
import type { Carroceria, ColorCarro } from "./datos/apariencia";
import { Image } from "expo-image";
import { useId } from "react";
import { Platform, View } from "react-native";
import { fotoModelo } from "./datos/foto-modelo";
import { useFotoReferencia } from "./foto-referencia";
import { Texto, crearEstilos, estilos, tonos } from "./visual";

// Geometría original: el frente a la derecha deja ver el lateral y la cara delantera.
const formas = {
  sedan: { cuerpo: "M26 126 Q27 111 54 107 L83 73 Q91 65 112 65 L168 65 Q181 65 193 79 L220 108 L278 115 Q304 119 311 137 L311 150 Q309 159 293 159 L32 159 Q21 155 22 143Z", vidrio: "M67 106 L93 77 L128 77 L128 108Z M139 77 L168 77 Q177 77 185 88 L202 109 L139 108Z", frente: "M278 115 Q304 119 311 137 L311 150 Q309 159 293 159 L275 157Z" },
  suv: { cuerpo: "M24 117 L38 76 Q41 62 57 62 L171 62 Q185 63 195 79 L220 108 L278 113 Q305 117 311 138 L311 153 Q308 163 291 163 L31 163 Q20 157 22 140Z", vidrio: "M42 105 L50 76 L86 76 L86 105Z M97 76 L133 76 L133 106 L97 105Z M145 76 L168 76 Q176 77 184 91 L196 107 L145 106Z", frente: "M278 113 Q305 117 311 138 L311 153 Q308 163 291 163 L275 161Z" },
  hatchback: { cuerpo: "M29 124 L44 84 Q48 71 66 71 L154 71 Q167 72 178 86 L200 111 L264 118 Q288 122 299 142 L299 152 Q296 161 281 161 L35 161 Q23 157 25 143Z", vidrio: "M48 108 L58 83 L102 83 L102 109Z M114 83 L151 83 Q158 84 166 94 L180 111 L114 109Z", frente: "M264 118 Q288 122 299 142 L299 152 Q296 161 281 161 L261 159Z" },
  pickup: { cuerpo: "M20 110 L103 110 L104 74 Q105 62 119 62 L176 62 Q187 64 194 80 L210 108 L278 115 Q305 121 313 140 L313 155 Q310 165 293 165 L25 165 Q17 160 18 145Z", vidrio: "M116 77 L140 77 L140 106 L115 106Z M151 77 L173 77 Q179 78 184 90 L191 107 L151 106Z", frente: "M278 115 Q305 121 313 140 L313 155 Q310 165 293 165 L275 163Z" },
  coupe: { cuerpo: "M25 133 Q28 118 58 116 L105 80 Q118 72 140 74 L173 76 Q185 78 199 94 L217 114 L282 122 Q307 129 313 145 L311 157 L32 161 Q19 157 22 143Z", vidrio: "M80 113 L112 87 Q119 84 137 86 L137 113Z M149 87 L171 89 Q180 91 195 113 L149 113Z", frente: "M282 122 Q307 129 313 145 L311 157 L278 159Z" },
  convertible: { cuerpo: "M24 130 Q26 117 49 115 L134 115 L161 82 Q165 78 171 83 L198 115 L277 120 Q304 126 311 143 L311 156 L32 161 Q20 157 22 143Z", vidrio: "M149 113 L164 92 L181 113Z", frente: "M277 120 Q304 126 311 143 L311 156 L274 158Z" },
  mpv: { cuerpo: "M24 125 L36 66 Q40 54 54 54 L165 54 Q184 56 196 76 L222 109 L277 116 Q303 121 311 140 L311 154 Q308 163 290 163 L31 163 Q20 158 22 142Z", vidrio: "M40 104 L47 69 L85 69 L85 104Z M97 69 L137 69 L137 106 L97 105Z M149 69 L165 69 Q177 72 185 87 L200 108 L149 106Z", frente: "M277 116 Q303 121 311 140 L311 154 Q308 163 290 163 L274 161Z" },
  familiar: { cuerpo: "M23 125 L39 80 Q43 67 58 67 L173 67 Q185 68 198 86 L219 110 L278 117 Q304 122 311 141 L311 154 Q307 162 292 162 L30 162 Q20 156 22 143Z", vidrio: "M43 107 L52 80 L91 80 L91 107Z M103 80 L140 80 L140 108 L103 107Z M152 80 L172 80 Q180 81 188 94 L200 109 L152 108Z", frente: "M278 117 Q304 122 311 141 L311 154 Q307 162 292 162 L275 160Z" },
};

export function CarroIlustrado({ carroceria, color, tamano = 320, marca, modelo, credito = true, enBanner = false }: {
  carroceria: Carroceria | null; color: ColorCarro; tamano?: number; marca?: string | null; modelo?: string | null; credito?: boolean; enBanner?: boolean;
}) {
  const foto = fotoModelo(marca, modelo);
  const sombra = useId().replaceAll(":", "");
  const imagen = useFotoReferencia(foto?.archivo, color);
  if (foto && imagen) return <View testID="foto-modelo" style={{ width: tamano, maxWidth: "100%", gap: 4, padding: 8 }}>
    <View testID="escenario-foto" style={local.escenario}>
      <Svg pointerEvents="none" width="100%" height={enBanner ? 52 : 32} viewBox={enBanner ? "0 0 340 52" : "0 0 340 32"} style={local.sombra} aria-hidden>
        <Defs><RadialGradient id={sombra}><Stop offset="0" stopColor={tonos.dibujo.sombra} stopOpacity={enBanner ? 0.6 : 0.18} /><Stop offset="1" stopColor={tonos.dibujo.sombra} stopOpacity={0} /></RadialGradient></Defs>
        <Ellipse cx={170} cy={enBanner ? 26 : 16} rx={enBanner ? 165 : 145} ry={enBanner ? 24 : 14} fill={`url(#${sombra})`} />
      </Svg>
      <Image testID="foto-referencia" source={imagen.recurso} accessible={false} aria-hidden
        recyclingKey={imagen.archivo} loading="eager" contentFit="contain"
        style={{ width: "100%", height: tamano * 0.58 }} onError={imagen.alFallar} />
    </View>
    {/* Crédito en una sola línea chica: la licencia lo pide, pero no debe competir con el carro. */}
    {credito && <View style={local.credito}><Texto style={local.creditoTexto}>Foto de referencia del modelo</Texto>
      <Texto style={local.creditoTexto}>·</Texto><Texto style={local.creditoTexto}>{imagen.rotulo}</Texto><Texto style={local.creditoTexto}>·</Texto>
      <Texto style={local.creditoTexto}>Foto: {foto.autor} · {foto.licencia}</Texto></View>}
  </View>;
  const forma = formas[carroceria ?? "sedan"];
  const d = tonos.dibujo;
  return <Svg testID="carro-ilustrado" accessible={Platform.OS === "web" ? undefined : false} width={tamano} height={tamano * 0.58} viewBox="0 0 340 197" aria-hidden>
    <Defs><RadialGradient id={sombra}><Stop offset="0" stopColor={d.sombra} stopOpacity={enBanner ? 0.4 : 0.18} /><Stop offset="1" stopColor={d.sombra} stopOpacity={0} /></RadialGradient></Defs>
    <Ellipse cx={172} cy={177} rx={enBanner ? 165 : 147} ry={enBanner ? 18 : 12} fill={`url(#${sombra})`} />
    <Path d={forma.cuerpo} fill={tonos.pinturas[color]} stroke={d.contorno} strokeWidth={3.5} strokeLinejoin="round" />
    <Path d={forma.frente} fill={d.contorno} opacity={0.14} />
    <Path d={forma.vidrio} fill={d.vidrio} stroke={d.contorno} strokeWidth={3} strokeLinejoin="round" />
    <Path d="M49 123 L253 127" stroke={d.brillo} strokeWidth={4} opacity={0.45} strokeLinecap="round" />
    {carroceria === "pickup" && <Path d="M28 111 L96 111 L96 132" fill="none" stroke={d.contorno} strokeWidth={4} strokeLinejoin="round" />}
    {carroceria === "convertible" && <G fill={d.contorno}><Rect x={72} y={100} width={24} height={17} rx={8} /><Rect x={112} y={100} width={23} height={17} rx={8} /></G>}
    <Path d="M137 115 L137 143 M160 122 L173 122" stroke={d.contorno} opacity={0.5} strokeWidth={3} strokeLinecap="round" />
    <G transform={carroceria === "hatchback" ? "translate(-14 0)" : undefined}>
      <Path d="M219 114 L272 126 L305 136" fill="none" stroke={d.contorno} opacity={0.18} strokeWidth={2} />
      <Path d="M271 130 L279 132 M299 136 L304 137" stroke={d.luz} strokeWidth={6} strokeLinecap="round" />
      <Path d="M282 141 L293 144" stroke={d.contorno} strokeWidth={4} strokeLinecap="round" />
    </G>
    <Path d="M29 130 L36 131" stroke={d.trasera} strokeWidth={7} strokeLinecap="round" />
    <Path d="M285 149 L302 151" stroke={d.contorno} strokeWidth={5} strokeLinecap="round" />
    {[69, 243].map((x) => <G key={x}>
      <Circle cx={x} cy={155} r={23} fill={d.llanta} stroke={d.contorno} strokeWidth={3} />
      <Circle cx={x} cy={155} r={13} fill={d.rin} />
      <Circle cx={x} cy={155} r={5} fill={d.llanta} />
      <Path d={`M${x - 7} 148 L${x + 7} 162 M${x - 7} 162 L${x + 7} 148`} stroke={d.llanta} strokeWidth={2} />
    </G>)}
  </Svg>;
}

const local = crearEstilos(() => ({
  escenario: { justifyContent: "center" },
  sombra: { position: "absolute", bottom: 8, left: 0, right: 0 },
  credito: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 4, paddingHorizontal: 8 },
  creditoTexto: { color: tonos.secundario, fontSize: 11, lineHeight: 15 },
}));

