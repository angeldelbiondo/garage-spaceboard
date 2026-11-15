import type { PropsWithChildren, ReactNode } from "react";
import { Appearance, Pressable, ScrollView, StyleSheet, Text, View, type ColorSchemeName, type ImageStyle, type TextProps, type TextStyle, type ViewStyle } from "react-native";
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

export function Boton({ titulo, alPulsar, secundario, compacto, bloqueado }: {
  titulo: string;
  alPulsar: () => void;
  secundario?: boolean;
  compacto?: boolean;
  bloqueado?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={bloqueado}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.boton, secundario && estilos.botonSecundario,
        compacto && estilos.compacto, pressed && estilos.presionado, bloqueado && estilos.bloqueado,
      ]}
    >
      <Texto style={[estilos.etiqueta, secundario && estilos.etiquetaSecundaria]}>{titulo}</Texto>
    </Pressable>
  );
}

/** Encabezado de color de un universo (Garaje, Rutas, Recordatorios, IA): dice dónde estás. */
export function Universo({ nombre, titulo, bajada, children }: PropsWithChildren<{ nombre: NombreUniverso; titulo: string; bajada?: string }>) {
  const u = tonos.universos[nombre];
  return (
    <View style={[estilos.universo, { backgroundColor: u.color }]}>
      <Texto accessibilityRole="header" style={[estilos.titulo, { color: u.sobre }]}>{titulo}</Texto>
      {!!bajada && <Texto style={[estilos.bajada, { color: u.sobre }]}>{bajada}</Texto>}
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
  texto: { color: tonos.texto, fontFamily: "Nunito", fontSize: 16 },
  titulo: { fontSize: 34, fontWeight: "900", letterSpacing: -1, lineHeight: 39 },
  bajada: { color: tonos.secundario, fontSize: 16, lineHeight: 23 },
  subtitulo: { fontSize: 21, fontWeight: "800" },
  nota: { color: tonos.secundario, fontSize: 14, lineHeight: 20 },
  aviso: { color: tonos.error, fontSize: 15, lineHeight: 22 },
  correcto: { color: tonos.verde, fontWeight: "800" },
  universo: { padding: 20, borderRadius: 24, gap: 10 },
  tarjeta: { padding: 16, borderRadius: 20, borderWidth: 2, borderColor: tonos.linea, gap: 8 },
  boton: {
    minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 16,
    borderWidth: 1, borderBottomWidth: 5, borderColor: tonos.relieve, backgroundColor: tonos.accion,
    paddingVertical: 10, paddingHorizontal: 18,
  },
  compacto: { alignSelf: "flex-end", minHeight: 56, minWidth: 148 },
  botonSecundario: { backgroundColor: tonos.fondo, borderColor: tonos.linea, borderBottomWidth: 3 },
  etiqueta: { color: tonos.sobreAccion, fontWeight: "900", textAlign: "center", fontSize: 16 },
  etiquetaSecundaria: { color: tonos.enlace },
  presionado: { opacity: 0.82 },
  bloqueado: { opacity: 0.58 },
}));
