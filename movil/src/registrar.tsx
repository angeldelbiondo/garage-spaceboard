import { useRouter } from "expo-router";
import { Bell, Droplet, Fuel, Gauge, Wrench } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tiposEvento } from "./datos/bitacora";
import { useGaraje } from "./garaje-contexto";
import { Boton, Texto, estilos, tonos } from "./visual";

const opciones = [
  ["mantenimiento", Droplet, "Trabajos como aceite y filtro"],
  ["reparacion", Wrench, "Piezas, trabajo y costo"],
  ["combustible", Fuel, "Con el monto basta para empezar"],
  ["odometro", Gauge, "La lectura de tu tablero"],
  ["recordatorio", Bell, "Algo que te toca más adelante"],
] as const;

export function Registrar() {
  const [abierta, abrir] = useState(false);
  const [animar, cambiarAnimacion] = useState(false);
  const { activo, cargando, fallo } = useGaraje();
  const router = useRouter();

  useEffect(() => {
    let vigente = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((valor) => { if (vigente) cambiarAnimacion(!valor); }, () => {});
    const escucha = AccessibilityInfo.addEventListener("reduceMotionChanged", (valor) => cambiarAnimacion(!valor));
    return () => { vigente = false; escucha.remove(); };
  }, []);

  return (
    <>
      <Boton titulo="+ Registrar" compacto bloqueado={cargando || fallo} alPulsar={() => abrir(true)} />
      <Modal visible={abierta} transparent animationType={animar ? "slide" : "none"} onRequestClose={() => abrir(false)}>
        <View style={local.fondo}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => abrir(false)} accessible={false} />
          <SafeAreaView edges={["bottom", "left", "right"]} style={local.hoja} accessibilityViewIsModal>
            <ScrollView contentContainerStyle={local.contenido}>
              <Texto accessibilityRole="header" style={estilos.subtitulo}>¿Qué quieres registrar?</Texto>
              <Texto style={estilos.nota}>{activo?.apodo ?? "Agrega un carro para guardar su historial."}</Texto>
              {activo ? opciones.map(([tipo, Icono, detalle]) => {
                const titulo = tipo === "recordatorio" ? "Recordatorio" : tiposEvento[tipo];
                return (
                  <Pressable key={tipo} accessibilityRole="button" accessibilityLabel={titulo} style={local.fila} onPress={() => {
                    abrir(false);
                    if (tipo === "recordatorio") router.push({ pathname: "/aviso", params: { carroId: activo.id } });
                    else router.push({ pathname: "/evento", params: { carroId: activo.id, tipo } });
                  }}>
                    <Icono color={tonos.enlace} size={24} />
                    <View style={{ flex: 1 }}>
                      <Texto style={{ fontWeight: "900" }}>{titulo}</Texto>
                      <Texto style={estilos.nota}>{detalle}</Texto>
                    </View>
                  </Pressable>
                );
              }) : <Boton titulo="Agregar carro" alPulsar={() => { abrir(false); router.push("/carro"); }} />}
              <Boton titulo="Cerrar" secundario alPulsar={() => abrir(false)} />
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const local = StyleSheet.create({
  fondo: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: "#161E1970" },
  hoja: { width: "100%", maxWidth: 520, maxHeight: "90%", backgroundColor: tonos.blanco, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  contenido: { padding: 20, gap: 10 },
  fila: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 56,
    borderWidth: 1, borderBottomWidth: 3, borderColor: tonos.linea, borderRadius: 14, padding: 10 },
});
