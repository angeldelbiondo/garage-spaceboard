import { Suspense } from "react";
import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { iniciarDatos } from "../datos/garaje";
import { GarajeProvider } from "../garaje-contexto";
import { SincronizarAvisos } from "../avisos-ui";
import { Boton, Pantalla, Texto, estilos, fijarEsquema, tonos } from "../visual";

function Carga() {
  return (
    <View style={[estilos.fondo, { alignItems: "center", justifyContent: "center", gap: 12 }]}>
      <ActivityIndicator color={tonos.enlace} />
      <Texto>Cargando tu garaje…</Texto>
    </View>
  );
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Pantalla completa>
      <Texto accessibilityRole="header" style={estilos.titulo}>No pudimos abrir el garaje</Texto>
      <Texto style={estilos.bajada}>Vuelve a intentar para abrir tu historial.</Texto>
      <Boton titulo="Volver a intentar" alPulsar={() => void retry()} />
    </Pantalla>
  );
}

export default function Layout() {
  const modo = useColorScheme();
  fijarEsquema(modo);
  const [fuenteLista, errorFuente] = useFonts({ Nunito: require("../../assets/nunito.ttf") });
  if (!fuenteLista && !errorFuente) return <Carga />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}><Suspense fallback={<Carga />}>
      <SQLiteProvider key={modo ?? "claro"} databaseName="garaje.db" onInit={iniciarDatos} useSuspense>
        <GarajeProvider>
          <StatusBar style="auto" />
          <SincronizarAvisos />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tonos.fondo } }}>
            <Stack.Screen name="(pestanas)" />
            <Stack.Screen name="viaje" />
            <Stack.Screen name="ficha" options={{ headerShown: false }} />
            <Stack.Screen name="encuadre" options={{ headerShown: false, gestureEnabled: false }} />
          </Stack>
        </GarajeProvider>
      </SQLiteProvider>
    </Suspense></GestureHandlerRootView>
  );
}
