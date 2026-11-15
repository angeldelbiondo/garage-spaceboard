import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { combustibles, dinero, fechaLegible, leerEventos, tiposEvento, type Carro } from "../../datos/bitacora";
import { nombreSugerido } from "../../datos/vehiculos";
import { VistaFoto } from "../../fotos-ui";
import { useGaraje } from "../../garaje-contexto";
import { EstadoLectura, Fila, SelectorCarro, useLectura } from "../../garaje-ui";
import { Boton, Pantalla, Texto, Universo, estilos, tonos } from "../../visual";

const numero = new Intl.NumberFormat("es-PA");

export default function Garaje() {
  const router = useRouter();
  const visible = useIsFocused();
  const { activo, cargando, fallo, recargar } = useGaraje();
  if (!visible) return null;
  return (
    <Pantalla flotante>
      {cargando || fallo ? <EstadoLectura fallo={fallo} reintentar={() => void recargar()} /> : activo ? <>
        <Historial key={activo.id} carro={activo} />
      </> : (
        <Universo nombre="garaje" titulo="Mi garaje" bajada="Tu carro, lo que le haces y lo que le toca.">
          <Image source={require("../../../assets/carro-naranja.png")} contentFit="contain" style={{ height: 164 }} accessible={false} />
          <Texto style={[estilos.subtitulo, { color: tonos.universos.garaje.sobre }]}>Tu primer carro</Texto>
          <Texto style={[estilos.bajada, { color: tonos.universos.garaje.sobre }]}>Elige la marca y el modelo, y empieza a guardar lo que le haces.</Texto>
          <Boton titulo="Agregar primer carro" secundario alPulsar={() => router.push("/carro")} />
        </Universo>
      )}
    </Pantalla>
  );
}

function Historial({ carro }: { carro: Carro }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const leer = useCallback(() => leerEventos(db, carro.id), [db, carro.id]);
  const { datos, fallo, reintentar } = useLectura(leer);
  const [extras, mostrarExtras] = useState(false);
  // Si el nombre visible ya es la marca y el modelo, no se repiten debajo.
  const marcaModelo = nombreSugerido(carro.marca, carro.modelo);
  const detalle = [marcaModelo === carro.apodo ? null : marcaModelo, carro.anio,
    carro.motor ?? (carro.combustible === "gasolina" ? null : combustibles[carro.combustible])].filter(Boolean).join(" · ");
  return (
    <>
      <Universo nombre="garaje" titulo="Mi garaje">
        {carro.foto && <VistaFoto archivo={carro.foto} etiqueta={`Foto de ${carro.apodo}`} />}
        <Texto style={[estilos.subtitulo, { color: tonos.universos.garaje.sobre }]}>{carro.apodo}</Texto>
        {!!detalle && <Texto style={[estilos.nota, { color: tonos.universos.garaje.sobre }]}>{detalle}</Texto>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Boton titulo="Editar carro" secundario alPulsar={() => router.push({ pathname: "/carro", params: { id: carro.id } })} />
          <Boton titulo="Agregar carro" secundario alPulsar={() => router.push("/carro")} />
        </View>
      </Universo>
      <SelectorCarro />
      <Texto accessibilityRole="header" style={estilos.subtitulo}>Línea de tiempo</Texto>
      {datos === undefined ? <EstadoLectura fallo={fallo} reintentar={reintentar} />
        : datos.length === 0 ? <Texto style={estilos.bajada}>Usa Registrar para guardar el primer cambio de {carro.apodo}.</Texto>
        : datos.map((evento) => <Fila key={evento.id} titulo={evento.titulo ?? tiposEvento[evento.tipo]}
          detalle={[evento.titulo ? tiposEvento[evento.tipo] : null, fechaLegible(evento.fecha), evento.odometro === null ? "" : numero.format(evento.odometro) + " km",
            evento.costo === null ? "" : dinero(evento.costo)].filter(Boolean).join(" · ")}
          abrir={() => router.push({ pathname: "/evento", params: { id: evento.id, carroId: carro.id } })} />)}
      <Boton titulo={extras ? "Ocultar opciones de la línea de tiempo" : "Anotar falla o nota"} secundario alPulsar={() => mostrarExtras(!extras)} />
      {extras && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Boton titulo="Anotar falla" secundario alPulsar={() => router.push({ pathname: "/evento", params: { carroId: carro.id, tipo: "falla" } })} />
        <Boton titulo="Agregar nota" secundario alPulsar={() => router.push({ pathname: "/evento", params: { carroId: carro.id, tipo: "nota" } })} />
      </View>}
    </>
  );
}
