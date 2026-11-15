import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Route } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { leerViajes, type Viaje } from "../../rutas/datos";
import { duracion, numero } from "../../rutas/resumen";
import { Boton, Pantalla, Texto, estilos, tonos } from "../../visual";

export default function Rutas() {
  const router = useRouter();
  const db = useSQLiteContext();
  const [viajes, guardarLista] = useState<Viaje[]>([]);
  const [lectura, cambiarLectura] = useState<"cargando" | "lista" | "error">("cargando");
  const [intento, reintentar] = useState(0);

  useFocusEffect(useCallback(() => {
    let visible = true;
    cambiarLectura("cargando");
    leerViajes(db).then(
      (lista) => {
        if (!visible) return;
        guardarLista(lista);
        cambiarLectura("lista");
      },
      () => { if (visible) cambiarLectura("error"); }
    );
    return () => { visible = false; };
  }, [db, intento]));

  return (
    <Pantalla flotante>
      <Texto accessibilityRole="header" style={estilos.titulo}>Rutas</Texto>
      <View style={[estilos.tarjeta, { backgroundColor: tonos.suave, borderColor: tonos.suave }]}>
        <Route color={tonos.enlace} size={36} />
        <Texto style={estilos.subtitulo}>¿A dónde fuiste?</Texto>
        <Texto style={estilos.bajada}>Guarda cuánto recorriste y mira cuánto pudo costarte en combustible.</Texto>
        <Boton titulo="Registrar con GPS" alPulsar={() => router.push("/viaje?modo=gps")} />
        <Boton titulo="Ver un ejemplo" secundario alPulsar={() => router.push("/viaje?modo=ejemplo")} />
      </View>
      <Texto accessibilityRole="header" style={estilos.subtitulo}>Tus viajes</Texto>
      {lectura === "cargando" && <Texto accessibilityLiveRegion="polite">Abriendo tu historial…</Texto>}
      {lectura === "error" && <>
        <Texto accessibilityRole="alert" style={estilos.aviso}>No pudimos leer tu historial.</Texto>
        <Boton titulo="Volver a intentar" alPulsar={() => reintentar(intento + 1)} secundario />
      </>}
      {lectura === "lista" && viajes.length === 0 && <Texto style={estilos.bajada}>Tus viajes guardados aparecerán aquí.</Texto>}
      {lectura === "lista" && viajes.map((viaje) => (
        <Pressable key={viaje.id} accessibilityRole="button" style={estilos.tarjeta} onPress={() => router.push({ pathname: "/viaje", params: { id: viaje.id } })}>
          <Texto style={estilos.subtitulo}>{viaje.nombre}</Texto>
          <Texto style={estilos.nota}>{new Date(viaje.inicioMs).toLocaleDateString("es-PA", { dateStyle: "medium" })}</Texto>
          <Texto>
            {viaje.metros === null ? "Sin distancia" : numero.format(viaje.metros / 1000) + " km"} · {duracion(viaje.segundos)}
          </Texto>
          <Texto style={estilos.nota}>{viaje.origen === "gps" ? "Distancia GPS estimada" : "Registro manual"}{viaje.parcial ? " · Registro parcial" : ""}</Texto>
        </Pressable>
      ))}
    </Pantalla>
  );
}
