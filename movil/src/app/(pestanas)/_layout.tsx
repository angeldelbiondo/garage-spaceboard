import { useRouter } from "expo-router";
import { BottomTabBar, Tabs } from "expo-router/js-tabs";
import { Bell, CarFront, MessageCircle, Route } from "lucide-react-native";
import { View } from "react-native";
import { Boton, estilos, tonos } from "../../visual";

export default function Pestanas() {
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{
        headerShown: false, tabBarActiveTintColor: tonos.enlace, tabBarInactiveTintColor: tonos.secundario,
        tabBarActiveBackgroundColor: tonos.suave, tabBarStyle: { minHeight: 64, backgroundColor: tonos.blanco },
        tabBarLabelStyle: { fontFamily: "Nunito", fontWeight: "800", fontSize: 12 },
      }}
      tabBar={(props) => (
        <View style={{ backgroundColor: tonos.blanco }}>
          <View style={estilos.pie}>
            <Boton titulo="+ Registrar" compacto alPulsar={() => router.push("/viaje")} />
          </View>
          <BottomTabBar {...props} />
        </View>
      )}
    >
      <Tabs.Screen name="index" options={{ title: "Garaje", tabBarIcon: ({ color }) => <CarFront color={color} size={25} /> }} />
      <Tabs.Screen name="rutas" options={{ title: "Rutas", tabBarIcon: ({ color }) => <Route color={color} size={25} /> }} />
      <Tabs.Screen name="recordatorios" options={{ title: "Recordatorios", tabBarIcon: ({ color }) => <Bell color={color} size={25} /> }} />
      <Tabs.Screen name="ia" options={{ title: "IA", tabBarIcon: ({ color }) => <MessageCircle color={color} size={25} /> }} />
    </Tabs>
  );
}
