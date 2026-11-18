import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { ChevronRight, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type TextProps } from "react-native";
import { crearEstilos, tonos } from "./visual";

// Patrón en revisión: solo Ficha y su editor; el resto conserva el diseño aprobado anterior.
export function TextoFicha({ style, ...props }: TextProps) {
  return <Text {...props} style={[ficha.texto, style]} />;
}

export function IconoFicha({ nombre, respaldo: Respaldo, color = tonos.ficha.texto, size = 20 }: {
  nombre: SymbolViewProps["name"]; respaldo: LucideIcon; color?: string; size?: number;
}) {
  return Platform.OS === "ios"
    ? <SymbolView name={nombre} tintColor={color} size={size} weight="regular" style={{ width: size, height: size }} />
    : <Respaldo color={color} size={size} strokeWidth={1.6} aria-hidden />;
}

export function FilaFicha({ titulo, valor, detalle, icono, abrir, enlace, testID }: {
  titulo: string; valor?: string; detalle?: string; icono?: ReactNode; abrir: () => void; enlace?: boolean; testID?: string;
}) {
  return <Pressable testID={testID} accessibilityRole={enlace ? "link" : "button"}
    accessibilityLabel={[titulo, valor, detalle].filter(Boolean).join(": ")} onPress={abrir}
    style={({ pressed }) => [ficha.fila, pressed && ficha.pulsado]}>
    {icono}
    <View style={ficha.identidadFila}><TextoFicha style={ficha.rotuloFila}>{titulo}</TextoFicha>
      {!!detalle && <TextoFicha style={ficha.secundario}>{detalle}</TextoFicha>}</View>
    {!!valor && <TextoFicha style={ficha.valorFila}>{valor}</TextoFicha>}
    <IconoFicha nombre="chevron.right" respaldo={ChevronRight} size={16} color={tonos.ficha.secundario} />
  </Pressable>;
}

export function BotonFicha({ titulo, alPulsar, secundario = false, bloqueado = false }: {
  titulo: string; alPulsar: () => void; secundario?: boolean; bloqueado?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={bloqueado} accessibilityState={{ disabled: bloqueado }} onPress={alPulsar}
    style={({ pressed }) => [ficha.boton, secundario && ficha.botonSecundario, pressed && ficha.pulsado, bloqueado && { opacity: 0.6 }]}>
    <TextoFicha style={[ficha.etiqueta, secundario && { color: tonos.ficha.texto }]}>{titulo}</TextoFicha>
  </Pressable>;
}

export const ficha = crearEstilos(() => ({
  fondo: { flex: 1, backgroundColor: tonos.ficha.fondo },
  texto: { fontSize: 16, fontWeight: "400", color: tonos.ficha.texto },
  secundario: { fontSize: 13, color: tonos.ficha.secundario },
  titulo: { fontSize: 18, fontWeight: "600", color: tonos.ficha.texto, paddingTop: 20, paddingBottom: 4 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tonos.ficha.linea },
  identidadFila: { flex: 1, minWidth: 0, gap: 4 },
  rotuloFila: { fontSize: 15 },
  valorFila: { flexShrink: 1, maxWidth: "60%", textAlign: "right", fontSize: 15, fontVariant: ["tabular-nums"] },
  boton: { minHeight: 50, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12,
    backgroundColor: tonos.ficha.accion, alignItems: "center", justifyContent: "center" },
  botonSecundario: { backgroundColor: tonos.ficha.fondo },
  etiqueta: { color: tonos.ficha.sobreAccion, fontSize: 16, fontWeight: "500", textAlign: "center" },
  control: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  pie: { paddingHorizontal: 20, paddingTop: 10, gap: 8, backgroundColor: tonos.ficha.fondo },
  pulsado: { opacity: 0.65 },
  error: { color: tonos.error, fontSize: 15 },
}));
