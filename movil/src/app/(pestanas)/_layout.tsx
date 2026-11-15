import { NativeTabs } from "expo-router/native-tabs";
import { View } from "react-native";
import { Registrar } from "../../registrar";

// prueba: barra nativa (Liquid Glass en iOS 26, Material en Android). La web conserva _layout.web.tsx.
// Registrar va en la zona flotante sobre la barra (solo iOS 26); en Android falta ubicarlo si la prueba sale bien.
export default function Pestanas() {
  return (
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
      <NativeTabs.BottomAccessory>
        <View style={{ flex: 1, alignItems: "flex-end", justifyContent: "center", paddingHorizontal: 8 }}>
          <Registrar />
        </View>
      </NativeTabs.BottomAccessory>
    </NativeTabs>
  );
}
