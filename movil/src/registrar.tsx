import * as Haptics from "expo-haptics";
import { BlurView, type BlurViewProps } from "expo-blur";
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { useRouter } from "expo-router";
import { Bell, Droplet, Fuel, Gauge, Plus, Wrench } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, Animated, Modal, Platform, Pressable, StyleSheet, View, useColorScheme } from "react-native";
import { useGaraje } from "./garaje-contexto";
import type { Carro } from "./datos/bitacora";
import { crearEstilos, paletas, Texto, tonos, universoDe } from "./visual";

/*
 * Registrar como menú del botón (FAB menu de Material 3): se abre desde el mismo botón, pegado a la
 * derecha, con un velo que enfoca las opciones. El «+» gira hasta «×» y las opciones salen de la esquina superior
 * del botón, la más cercana primero. Orden de abajo hacia arriba por frecuencia esperada: lo que se
 * registra más seguido queda más cerca del pulgar. https://m3.material.io/components/fab-menu/guidelines
 */
const opciones = [
  { tipo: "combustible", titulo: "Combustible", Icono: Fuel },
  { tipo: "odometro", titulo: "Kilometraje", Icono: Gauge },
  { tipo: "mantenimiento", titulo: "Mantenimiento", Icono: Droplet },
  { tipo: "reparacion", titulo: "Reparación", Icono: Wrench },
  { tipo: "recordatorio", titulo: "Recordatorio", Icono: Bell },
] as const;

type Rect = { x: number; y: number; w: number; h: number };
const resorte = { useNativeDriver: true, damping: 20, stiffness: 420, mass: 0.6 } as const;
const vidrioNativo = Platform.OS === "ios" && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

function Vidrio({ fondo, boton = false }: { fondo?: BlurViewProps["blurTarget"]; boton?: boolean }) {
  const modo = useColorScheme() === "dark" ? "dark" : "light";
  const forma = [StyleSheet.absoluteFill, { borderRadius: boton ? 18 : 999, overflow: "hidden" as const }];
  return <View testID="vidrio-registrar" pointerEvents="none" accessible={false} style={forma}>
    {vidrioNativo
      ? <GlassView glassEffectStyle="regular" colorScheme={modo} style={forma} />
      : <BlurView tint={modo} intensity={65} blurTarget={Platform.OS === "android" ? fondo : undefined}
          blurMethod={Platform.OS === "android" ? "dimezisBlurView" : undefined} style={forma} />}
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tonos.vidrio.fondo }]} />
  </View>;
}

function useMovimientoReducido() {
  const [reducido, cambiar] = useState(false);
  useEffect(() => {
    let vigente = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((valor) => { if (vigente) cambiar(valor); }, () => {});
    const escucha = AccessibilityInfo.addEventListener("reduceMotionChanged", cambiar);
    return () => { vigente = false; escucha.remove(); };
  }, []);
  return reducido;
}

export function Registrar({ fondoVidrio, carro, ancho = false }: { fondoVidrio?: BlurViewProps["blurTarget"]; carro?: Carro; ancho?: boolean }) {
  const router = useRouter();
  const garaje = useGaraje();
  const activo = carro ?? garaje.activo;
  const { cargando, fallo } = garaje;
  const reducido = useMovimientoReducido();
  const ancla = useRef<ComponentRef<typeof View>>(null);
  const [rect, medir] = useState<Rect>();
  const [abierto, abrir] = useState(false);
  const giro = useRef(new Animated.Value(0)).current;
  const salidas = useRef(opciones.map(() => new Animated.Value(0))).current;

  function mostrar() {
    if (!activo) return router.push("/carro");
    ancla.current?.measureInWindow((x, y, w, h) => {
      medir({ x, y, w, h });
      abrir(true);
      if (Platform.OS !== "web") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      if (reducido) {
        giro.setValue(1);
        salidas.forEach((valor) => valor.setValue(1));
        return;
      }
      Animated.parallel([
        Animated.spring(giro, { toValue: 1, ...resorte }),
        Animated.stagger(28, salidas.map((valor) => Animated.spring(valor, { toValue: 1, ...resorte, damping: 17 }))),
      ]).start();
    });
  }

  function cerrar() {
    const fin = () => abrir(false);
    if (reducido) {
      giro.setValue(0);
      salidas.forEach((valor) => valor.setValue(0));
      return fin();
    }
    Animated.parallel([
      Animated.timing(giro, { toValue: 0, duration: 130, useNativeDriver: true }),
      Animated.stagger(15, [...salidas].reverse().map((valor) => Animated.timing(valor, { toValue: 0, duration: 90, useNativeDriver: true }))),
    ]).start(fin);
  }

  function elegir(tipo: (typeof opciones)[number]["tipo"]) {
    if (!activo) return;
    giro.setValue(0);
    salidas.forEach((valor) => valor.setValue(0));
    abrir(false);
    if (tipo === "recordatorio") router.push({ pathname: "/aviso", params: { carroId: activo.id } });
    else router.push({ pathname: "/evento", params: { carroId: activo.id, tipo } });
  }

  return (
    <>
      <View ref={ancla} collapsable={false} style={[local.ancla, ancho && { flex: 1, alignSelf: "stretch" }, abierto && { opacity: 0 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Registrar"
          accessibilityHint={activo ? "Abre los tipos de registro" : "Agrega tu primer carro"}
          accessibilityState={{ expanded: false, disabled: cargando || fallo }} disabled={cargando || fallo} onPress={mostrar}
          style={({ pressed }) => [local.boton, pressed && local.presionado, (cargando || fallo) && { opacity: 0.58 }]}>
          <Plus color={tonos.sobreAccion} size={22} strokeWidth={3} />
          <Texto style={local.etiqueta}>Registrar</Texto>
        </Pressable>
      </View>

      <Modal visible={abierto} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={cerrar}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, local.velo,
          { opacity: giro.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: "clamp" }) }]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={cerrar} accessible={false} />
        {rect && activo && (
          <View accessibilityViewIsModal style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View pointerEvents="box-none" style={[local.columna, { width: rect.x + rect.w, height: Math.max(0, rect.y - 12) }]}>
              <Animated.View style={[local.contexto, { opacity: salidas[salidas.length - 1] }]}>
                <Texto style={local.contextoTexto} numberOfLines={1}>En {activo.apodo}</Texto>
              </Animated.View>
              {[...opciones.entries()].reverse().map(([i, { tipo, titulo, Icono }]) => {
                const valor = salidas[i];
                return (
                  <Animated.View key={tipo} style={{
                    // Liquid Glass necesita opacidad 1 en sus ancestros; conserva el resorte por transformación.
                    opacity: vidrioNativo ? 1 : valor.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1], extrapolate: "clamp" }),
                    transformOrigin: "right bottom",
                    transform: [
                      { translateY: valor.interpolate({ inputRange: [0, 1], outputRange: [28 + i * 6, 0] }) },
                      { scale: valor.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                    ],
                  }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${titulo} en ${activo.apodo}`} onPress={() => elegir(tipo)}
                      style={({ pressed }) => [local.opcion, pressed && local.presionado]}>
                      <Vidrio fondo={fondoVidrio} />
                      <View style={[local.icono, { backgroundColor: tonos.universos[universoDe[tipo]].suave }]}><Icono color={tonos[tipo]} size={20} strokeWidth={2.5} /></View>
                      <Texto style={local.opcionTexto}>{titulo}</Texto>
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
            <Animated.View style={[local.clon, { left: rect.x, top: rect.y, width: rect.w, height: rect.h },
              { transform: [{ scale: giro.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.9, 1] }) }] }]}>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar opciones de registro" accessibilityState={{ expanded: true }}
                onPress={cerrar} style={[local.boton, local.cerrar, { flex: 1 }]}>
                <Vidrio fondo={fondoVidrio} boton />
                <Animated.View style={{ transform: [{ rotate: giro.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "135deg"] }) }] }}>
                  <Plus color={tonos.texto} size={22} strokeWidth={3} />
                </Animated.View>
                <View>
                  <Animated.Text style={[local.etiqueta, local.cerrarTexto, { opacity: giro.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: "clamp" }) }]}>
                    Registrar
                  </Animated.Text>
                  <Animated.Text style={[local.etiqueta, local.cerrarTexto, StyleSheet.absoluteFill, { opacity: giro.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: "clamp" }) }]}>
                    Cerrar
                  </Animated.Text>
                </View>
              </Pressable>
            </Animated.View>
          </View>
        )}
      </Modal>
    </>
  );
}

const local = crearEstilos(() => ({
  ancla: { alignSelf: "flex-end" },
  boton: {
    minHeight: 56, minWidth: 148, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    borderRadius: 18, borderWidth: 1, borderBottomWidth: 5, borderColor: tonos.relieve, backgroundColor: tonos.accion, paddingHorizontal: 18,
  },
  presionado: { transform: [{ translateY: 2 }], borderBottomWidth: 3 },
  etiqueta: { color: tonos.sobreAccion, fontFamily: "Nunito", fontWeight: "900", fontSize: 16, textAlign: "center" },
  cerrar: { backgroundColor: undefined, borderColor: tonos.vidrio.borde, borderBottomWidth: 1 },
  cerrarTexto: { color: tonos.texto },
  clon: { position: "absolute", borderRadius: 18 },
  columna: { position: "absolute", left: 0, top: 0, justifyContent: "flex-end", alignItems: "flex-end", gap: 10 },
  velo: { backgroundColor: tonos.velo },
  contexto: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: paletas.claro.texto, maxWidth: 240 },
  contextoTexto: { color: paletas.claro.fondo, fontWeight: "800", fontSize: 14 },
  opcion: {
    width: 210, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 8, paddingRight: 18,
    borderRadius: 999, borderWidth: 1, borderColor: tonos.vidrio.borde,
    boxShadow: `0 6px 18px ${tonos.sombra}`,
  },
  icono: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: tonos.suave },
  opcionTexto: { fontWeight: "900", fontSize: 16 },
}));
