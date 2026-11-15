import { Suspense } from "react";
import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { iniciarDatos } from "../datos/garaje";
import { GarajeProvider } from "../garaje-contexto";
import { Boton, Pantalla, Texto, estilos, tonos } from "../visual";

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
  const [fuenteLista, errorFuente] = useFonts({ Nunito: require("../../assets/nunito.ttf") });
  if (!fuenteLista && !errorFuente) return <Carga />;

  return (
    <Suspense fallback={<Carga />}>
      <SQLiteProvider databaseName="garaje.db" onInit={iniciarDatos} useSuspense>
        <GarajeProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tonos.blanco } }}>
            <Stack.Screen name="(pestanas)" />
            <Stack.Screen name="viaje" />
          </Stack>
        </GarajeProvider>
      </SQLiteProvider>
    </Suspense>
  );
}
