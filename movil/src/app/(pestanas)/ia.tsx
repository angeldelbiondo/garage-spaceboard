import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Share } from "react-native";
import { hoyLocal, leerEventos } from "../../datos/bitacora";
import { hojaDeVida } from "../../datos/hoja-de-vida";
import { useGaraje } from "../../garaje-contexto";
import { EstadoLectura, Fila } from "../../garaje-ui";
import { leerViajesDelCarro } from "../../rutas/datos";
import { recorridosDe } from "../../rutas/semanal";
import { Boton, Pantalla, Texto, Universo, estilos } from "../../visual";

// El asistente llega en la fase 6 (PLAN-INICIO.md). Mientras tanto esta pestaña no es un callejón:
// ofrece lo que ya sirve hoy, el resumen del carro para el mecánico (DISENO.md, regla 2).
export default function IA() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { activo, cargando, fallo, recargar } = useGaraje();
  const [error, ponerError] = useState("");
  async function compartir() {
    if (!activo) return;
    ponerError("");
    try {
      const [eventos, viajes] = await Promise.all([leerEventos(db, activo.id), leerViajesDelCarro(db, activo.id)]);
      await Share.share({ message: hojaDeVida(activo, eventos, recorridosDe(viajes), hoyLocal()) });
    } catch {
      ponerError("No pudimos abrir el menú de compartir. Vuelve a intentar.");
    }
  }
  return (
    <Pantalla flotante>
      <Universo nombre="ia" titulo="IA" bajada="Lo que tu garaje ya puede contarte." />
      {cargando || fallo ? <EstadoLectura fallo={fallo} reintentar={() => void recargar()} /> : activo ? <>
        <Texto style={estilos.nota}>El asistente todavía no está disponible. Lo que ya puedes hacer:</Texto>
        <Fila titulo="Resumen para tu mecánico" detalle={`La hoja de vida de ${activo.apodo}, lista para WhatsApp`} abrir={() => void compartir()} />
        <Fila titulo="Lo que le toca" detalle="Tus recordatorios por fecha y por km" abrir={() => router.navigate("/recordatorios")} />
      </> : <>
        <Texto style={estilos.nota}>Agrega tu carro para que el garaje tenga algo que contarte.</Texto>
        <Boton titulo="Agregar carro" alPulsar={() => router.push("/carro")} />
      </>}
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
    </Pantalla>
  );
}
