import { useRouter } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { avisosVisibles, fechaLegible, hoyLocal, leerEventos, type Carro } from "../../datos/bitacora";
import { kmEstimado } from "../../datos/panel";
import { useGaraje } from "../../garaje-contexto";
import { leerViajesDelCarro } from "../../rutas/datos";
import { recorridosDe } from "../../rutas/semanal";
import { EstadoLectura, SelectorCarro, useLectura } from "../../garaje-ui";
import { TarjetaAvisos } from "../../avisos-ui";
import { Boton, Pantalla, Texto, Universo, crearEstilos, estilos, tonos } from "../../visual";

const numero = new Intl.NumberFormat("es-PA");

export default function Recordatorios() {
  const { activo, cargando, fallo, recargar } = useGaraje();
  const router = useRouter();
  const visible = useIsFocused();
  if (!visible) return null;
  return (
    <Pantalla flotante>
      <Universo nombre="recordatorios" titulo="Recordatorios" bajada="Lo próximo que le toca a tu carro." />
      {cargando || fallo ? <EstadoLectura fallo={fallo} reintentar={() => void recargar()} /> : activo ? <>
        <SelectorCarro />
        <TarjetaAvisos />
        <Lista key={activo.id} carro={activo} />
      </> : <>
        <Texto style={estilos.bajada}>Agrega un carro para apuntar lo próximo que le toca.</Texto>
        <Boton titulo="Agregar carro" alPulsar={() => router.push("/carro")} />
      </>}
    </Pantalla>
  );
}

function Lista({ carro }: { carro: Carro }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const leer = useCallback(async () => {
    const [eventos, viajes] = await Promise.all([leerEventos(db, carro.id), leerViajesDelCarro(db, carro.id)]);
    const odometro = kmEstimado(eventos, recorridosDe(viajes));
    return { avisos: await avisosVisibles(db, carro.id, undefined, odometro.km), estimado: odometro.estimado };
  }, [db, carro.id]);
  const { datos, fallo, reintentar } = useLectura(leer);
  return (
    <>
      <Boton titulo="Crear recordatorio" secundario alPulsar={() => router.push({ pathname: "/aviso", params: { carroId: carro.id } })} />
      {datos === undefined ? <EstadoLectura fallo={fallo} reintentar={reintentar} />
        : datos.avisos.length === 0 ? <Texto style={estilos.bajada}>Aquí verás lo próximo que le toca a {carro.apodo}.</Texto>
        : datos.avisos.map(({ id, titulo, vence, vencido, faltanKm }) => (
          <View key={id} style={local.fila}>
            <Texto style={local.titulo}>{titulo}</Texto>
            <Texto style={vence ? vencido ? local.vencido : estilos.nota : estilos.correcto}>{vence ? vencido ? datos.estimado && !(vence.fecha != null && vence.fecha <= hoyLocal()) ? "Ya toca (estimado)" : "Ya toca" : "Próximo" : "Cumplido"}</Texto>
            {vence?.fecha && <Texto>{vence.fecha <= hoyLocal() ? "Tocaba" : "Te toca"} el {fechaLegible(vence.fecha)}</Texto>}
            {vence?.km != null && <Texto>{vence.fecha ? "o " : ""}{faltanKm !== null && faltanKm <= 0 ? `${vence.fecha ? "t" : "T"}ocaba a los` : `${vence.fecha ? "" : "Te toca "}al llegar a`} {numero.format(vence.km)} km</Texto>}
            {faltanKm !== null && faltanKm > 0 && <Texto style={estilos.nota}>Faltan {datos.estimado ? "≈ " : ""}{numero.format(faltanKm)} km{datos.estimado ? " (estimado)" : ""}</Texto>}
          </View>
        ))}
    </>
  );
}

// Filas con línea fina (look adulto); el color del universo solo marca lo que ya toca.
const local = crearEstilos(() => ({
  fila: { paddingVertical: 14, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tonos.linea },
  titulo: { fontSize: 17, fontWeight: "500" },
  vencido: { color: tonos.universos.recordatorios.tinta, fontWeight: "600", fontSize: 14 },
}));
