import { NativeTabs } from "expo-router/native-tabs";
import { BlurTargetView } from "expo-blur";
import { useRef, type ComponentRef } from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Registrar } from "../../registrar";

// Barra nativa: Liquid Glass en iOS 26, Material en Android. La web conserva _layout.web.tsx.
// Registrar flota a la derecha, encima de la barra. La altura de la barra nativa no se puede medir;
// ponytail: separación fija por plataforma (iOS 26 ≈ 52 pt sobre el área segura, Material 80 dp), ajustar si cambia el sistema.
export default function Pestanas() {
  const fondoVidrio = useRef<ComponentRef<typeof View>>(null);
  const { bottom } = useSafeAreaInsets();
  const sobreBarra = bottom + (Platform.OS === "ios" ? 52 : 80) + 12;
  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={fondoVidrio} style={{ flex: 1 }}>
      <NativeTabs>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon sf={{ default: "car", selected: "car.fill" }} md="directions_car" />
          <NativeTabs.Trigger.Label>Garaje</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="rutas">
          <NativeTabs.Trigger.Icon sf="map" md="route" />
          <NativeTabs.Trigger.Label>Rutas</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="recordatorios">
          <NativeTabs.Trigger.Icon sf={{ default: "bell", selected: "bell.fill" }} md="notifications" />
          <NativeTabs.Trigger.Label>Recordatorios</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="ia">
          <NativeTabs.Trigger.Icon sf={{ default: "bubble.left", selected: "bubble.left.fill" }} md="chat" />
          <NativeTabs.Trigger.Label>IA</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      </BlurTargetView>
      <View pointerEvents="box-none" style={{ position: "absolute", right: 16, bottom: sobreBarra }}>
        <Registrar fondoVidrio={fondoVidrio} />
      </View>
    </View>
  );
}
