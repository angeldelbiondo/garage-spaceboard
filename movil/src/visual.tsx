import type { PropsWithChildren, ReactNode } from "react";
import { Bell, CarFront, MessageCircle, Route, type LucideIcon } from "lucide-react-native";
import { Appearance, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ColorSchemeName, type ImageStyle, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { paletas, universoDe, type NombreUniverso, type Tonos } from "./tema";
export { paletas, universoDe, type NombreUniverso, type Tonos };

let esquema: keyof typeof paletas = Appearance.getColorScheme() === "dark" ? "oscuro" : "claro";
/** La raíz llama esto al cambiar el modo del teléfono y vuelve a montar la app. */
export function fijarEsquema(modo: ColorSchemeName | null) {
  esquema = modo === "dark" ? "oscuro" : "claro";
}

// ponytail: los tonos leen el esquema al usarse; un cambio de modo con la app abierta la vuelve a montar
// (se pierde la navegación abierta). Cambiar a un contexto de tema si eso molesta.
export const tonos = new Proxy({} as Tonos, { get: (_, clave: keyof Tonos) => paletas[esquema][clave] });

/** Como StyleSheet.create, pero se rehace con los tonos del modo actual. */
export function crearEstilos<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(fabrica: () => T): T {
  const hechas: Partial<Record<keyof typeof paletas, T>> = {};
  return new Proxy({} as T, { get: (_, clave) => (hechas[esquema] ??= StyleSheet.create(fabrica()))[clave as keyof T] });
}

export function Texto({ style, ...props }: TextProps) {
  return <Text {...props} style={[estilos.texto, style]} />;
}

export function Boton({ titulo, alPulsar, secundario, compacto, bloqueado, peligro }: {
  titulo: string;
  alPulsar: () => void;
  secundario?: boolean;
  /** Acción destructiva: contorno con texto en el color de error. */
  peligro?: boolean;
  compacto?: boolean;
  bloqueado?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: !!bloqueado }}
      disabled={bloqueado}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.boton, (secundario || peligro) && estilos.botonSecundario,
        compacto && estilos.compacto, pressed && estilos.presionado, bloqueado && estilos.bloqueado,
      ]}
    >
      <Texto style={[estilos.etiqueta, secundario && estilos.etiquetaSecundaria, peligro && { color: tonos.error }]}>{titulo}</Texto>
    </Pressable>
  );
}

/**
 * Encabezado de un universo (Garaje, Rutas, Recordatorios, IA): dice dónde estás con un icono chico en su color.
 * Look adulto (DISENO.md): sin banner de color ni ilustración; el color vive solo en el icono.
 */
const iconos: Record<NombreUniverso, LucideIcon> = { garaje: CarFront, rutas: Route, recordatorios: Bell, ia: MessageCircle };

export function Universo({ nombre, titulo, bajada, children }: PropsWithChildren<{ nombre: NombreUniverso; titulo: string; bajada?: string }>) {
  const Icono = iconos[nombre];
  const { width } = useWindowDimensions();
  return (
    <View testID={`universo-${nombre}`} style={estilos.universo}>
      <View style={estilos.encabezadoUniverso}>
        <Icono color={tonos.universos[nombre].tinta} size={width < 360 ? 22 : 26} strokeWidth={1.8} aria-hidden />
        <Texto accessibilityRole="header" style={[estilos.titulo, estilos.tituloUniverso, width < 360 && estilos.tituloEstrecho]}>{titulo}</Texto>
      </View>
      {!!bajada && <Texto style={estilos.bajada}>{bajada}</Texto>}
      {children}
    </View>
  );
}

export function Pantalla({ children, pie, completa, flotante }: PropsWithChildren<{
  pie?: ReactNode;
  completa?: boolean;
  /** Deja espacio al final para que Registrar flotante no tape el último contenido. */
  flotante?: boolean;
}>) {
  return (
    <SafeAreaView edges={completa ? ["top", "right", "bottom", "left"] : ["top", "right", "left"]} style={estilos.fondo}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[estilos.contenido, flotante && { paddingBottom: 96 }]}>
        {children}
      </ScrollView>
      {pie && <View style={estilos.pie}>{pie}</View>}
    </SafeAreaView>
  );
}

export const estilos = crearEstilos(() => ({
  fondo: { flex: 1, backgroundColor: tonos.fondo },
  contenido: { width: "100%", maxWidth: 520, alignSelf: "center", padding: 20, paddingBottom: 24, gap: 16 },
  pie: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 20, paddingBottom: 12, gap: 8 },
  // Letra del sistema (San Francisco en iPhone, Roboto en Android): regular para texto, semibold para títulos.
  texto: { color: tonos.texto, fontSize: 16 },
  titulo: { fontSize: 30, fontWeight: "600", letterSpacing: -0.4, lineHeight: 36 },
  bajada: { color: tonos.secundario, fontSize: 15, lineHeight: 21 },
  subtitulo: { fontSize: 19, fontWeight: "600" },
  nota: { color: tonos.secundario, fontSize: 14, lineHeight: 20 },
  aviso: { color: tonos.error, fontSize: 15, lineHeight: 22 },
  correcto: { color: tonos.verde, fontWeight: "600" },
  universo: { gap: 8, paddingTop: 4 },
  encabezadoUniverso: { flexDirection: "row", alignItems: "center", gap: 10 },
  tituloUniverso: { flex: 1, minWidth: 0 },
  tituloEstrecho: { fontSize: 26, lineHeight: 31 },
  tarjeta: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: tonos.linea, gap: 8 },
  // Botón plano de radio 12, grafito; sin borde de relieve.
  boton: {
    minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 12,
    backgroundColor: tonos.accion, paddingVertical: 12, paddingHorizontal: 18,
  },
  compacto: { alignSelf: "flex-end", minHeight: 48, minWidth: 148 },
  botonSecundario: { backgroundColor: "transparent", borderWidth: 1, borderColor: tonos.linea },
  etiqueta: { color: tonos.sobreAccion, fontWeight: "500", textAlign: "center", fontSize: 16 },
  etiquetaSecundaria: { color: tonos.texto },
  presionado: { opacity: 0.7 },
  bloqueado: { opacity: 0.5 },
}));
