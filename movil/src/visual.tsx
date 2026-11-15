import type { PropsWithChildren, ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type TextProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export const tonos = {
  blanco: "#FFFFFF", grafito: "#292929", secundario: "#626262", linea: "#E3E3E3",
  naranja: "#FF9600", relieve: "#B75C00", enlace: "#984300", suave: "#FFF1DC",
  verde: "#326B19", verdeSuave: "#E9F6DF", error: "#B52A27",
};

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

export const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: tonos.blanco },
  contenido: { width: "100%", maxWidth: 520, alignSelf: "center", padding: 20, paddingBottom: 24, gap: 16 },
  pie: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 20, paddingBottom: 12, gap: 8 },
  texto: { color: tonos.grafito, fontFamily: "Nunito", fontSize: 16 },
  titulo: { fontSize: 34, fontWeight: "900", letterSpacing: -1, lineHeight: 39 },
  bajada: { color: tonos.secundario, fontSize: 16, lineHeight: 23 },
  subtitulo: { fontSize: 21, fontWeight: "800" },
  nota: { color: tonos.secundario, fontSize: 14, lineHeight: 20 },
  aviso: { color: tonos.error, fontSize: 15, lineHeight: 22 },
  correcto: { color: tonos.verde, fontWeight: "800" },
  tarjeta: { padding: 16, borderRadius: 20, borderWidth: 2, borderColor: tonos.linea, gap: 8 },
  boton: {
    minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 16,
    borderWidth: 1, borderBottomWidth: 5, borderColor: tonos.relieve, backgroundColor: tonos.naranja,
    paddingVertical: 10, paddingHorizontal: 18,
  },
  compacto: { alignSelf: "flex-end", minHeight: 56, minWidth: 148 },
  botonSecundario: { backgroundColor: tonos.blanco, borderColor: tonos.linea, borderBottomWidth: 3 },
  etiqueta: { fontWeight: "900", textAlign: "center", fontSize: 16 },
  etiquetaSecundaria: { color: tonos.enlace },
  presionado: { opacity: 0.82 },
  bloqueado: { opacity: 0.58 },
});
