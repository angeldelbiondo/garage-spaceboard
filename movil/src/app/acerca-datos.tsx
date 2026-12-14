import { Linking, Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Boton, Pantalla, Texto, estilos, tonos } from "../visual";
import { fotosModelos } from "../datos/fotos-modelos";
import { tienePintura } from "../datos/foto-modelo";

// «File:2024 Mazda CX-30 (front).jpg» → «2024 Mazda CX-30 (front)»: el título de Commons sin el ruido de archivo.
const tituloFoto = (titulo: string) => titulo.replace(/^File:/, "").replace(/\.(jpe?g|png|webp)$/i, "");

function Enlace({ rotulo, nombre, alPulsar }: { rotulo: string; nombre: string; alPulsar: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={nombre} onPress={alPulsar} style={{ minHeight: 44, justifyContent: "center" }}>
    <Texto style={{ color: tonos.texto, textDecorationLine: "underline", fontWeight: "500" }}>{rotulo}</Texto>
  </Pressable>;
}

export default function AcercaDatos() {
  const router = useRouter();
  const { foto: archivo } = useLocalSearchParams<{ foto?: string }>();
  const seleccion = fotosModelos.find((foto) => foto.archivo === archivo);
  const [error, ponerError] = useState("");
  const [avisos, verAvisos] = useState(false);
  const abrir = (url: string) => { ponerError(""); void Linking.openURL(url).catch(() => ponerError("No pudimos abrir el enlace. Puedes volver al alta y continuar sin conexión.")); };
  if (seleccion) return <Pantalla completa pie={<Boton titulo="Volver a la ficha" alPulsar={() => router.back()} />}>
    <Texto accessibilityRole="header" style={estilos.titulo}>Acerca de los datos</Texto>
    <Texto accessibilityRole="header" style={estilos.subtitulo}>Foto de {seleccion.marca} {seleccion.modelo}</Texto>
    <Texto>{tituloFoto(seleccion.titulo)}</Texto>
    <Texto>Foto: {seleccion.autor} · {seleccion.licencia}</Texto>
    <Texto style={estilos.bajada}>Referencia del modelo: puede mostrar otro año, versión o color. Garage Spaceboard eliminó el fondo; la imagen conserva su licencia.</Texto>
    {tienePintura(seleccion.archivo) && <Texto style={estilos.nota}>Garage Spaceboard simula la pintura sobre la carrocería. Las versiones con color conservan la misma licencia.</Texto>}
    {"placaAnonimizada" in seleccion && <Texto style={estilos.nota}>Placa anonimizada por Garage Spaceboard.</Texto>}
    {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
    <Boton titulo={`Ver ficha de ${seleccion.marca} ${seleccion.modelo}`} secundario alPulsar={() => abrir(seleccion.ficha)} />
    <Boton titulo={`Licencia ${seleccion.licencia}`} secundario alPulsar={() => abrir(seleccion.licenciaUrl)} />
  </Pantalla>;
  return <Pantalla completa pie={<Boton titulo="Volver al alta" alPulsar={() => router.back()} />}>
    <Texto accessibilityRole="header" style={estilos.titulo}>Acerca de los datos</Texto>
    <Texto>Datos de vehículos por VehiclesDB (vehiclesdb.com), bajo Creative Commons Atribución 4.0, combinados con Wikidata, bajo CC0.</Texto>
    <Texto style={estilos.bajada}>Unimos los nombres y alias, quitamos duplicados y filtramos autos. VehiclesDB aporta formas y orden por popularidad en sus registros internacionales; no es un ranking de Panamá.</Texto>
    <Texto style={estilos.bajada}>El catálogo puede tener errores o faltar modelos. Puedes escribir el tuyo y cambiar su forma. Las ilustraciones son propias y representan una carrocería, no un modelo exacto. Los años son orientativos: confírmalos en tu registro.</Texto>
    {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
    <Boton titulo="VehiclesDB · fuente y autores" secundario alPulsar={() => abrir("https://vehiclesdb.com")} />
    <Boton titulo="Licencia CC BY 4.0" secundario alPulsar={() => abrir("https://creativecommons.org/licenses/by/4.0/")} />
    <Boton titulo="Wikidata · CC0" secundario alPulsar={() => abrir("https://www.wikidata.org/wiki/Wikidata:Licensing")} />
    <Boton titulo={avisos ? "Ocultar avisos de las fuentes" : "Ver avisos de las fuentes"} secundario alPulsar={() => verAvisos(!avisos)} />
    {avisos && <Texto style={estilos.nota}>{require("../datos/vehiclesdb-atribucion.json").texto}</Texto>}
    <Texto accessibilityRole="header" style={estilos.subtitulo}>Especificaciones: Wikipedia (CC BY-SA 4.0)</Texto>
    <Texto style={estilos.bajada}>Garage Spaceboard adapta los infobox de Wikipedia en inglés a listas por generación. Son opciones globales, no versiones confirmadas para Panamá ni combinaciones garantizadas de motor, transmisión y tracción. En la ficha del carro puedes abrir el artículo y la revisión usados. El catálogo puede estar incompleto; siempre puedes anotar tu motor.</Texto>
    <Boton titulo="Licencia de especificaciones · CC BY-SA 4.0" secundario alPulsar={() => abrir("https://creativecommons.org/licenses/by-sa/4.0/")} />
    <Texto style={estilos.nota}>Los autores figuran en el historial de cada artículo enlazado desde la ficha.</Texto>
    <Texto accessibilityRole="header" style={estilos.subtitulo}>Fotos de referencia</Texto>
    <Texto style={estilos.bajada}>Fotos de Wikimedia Commons. Pueden mostrar otro año, versión o color. Cada una fue recortada (fondo eliminado) por Garage Spaceboard. Las derivadas CC BY-SA conservan esa licencia y su versión.</Texto>
    {fotosModelos.map((foto) => <View key={foto.archivo} style={{ gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: tonos.linea }}>
      <Texto style={estilos.subtitulo}>{foto.marca} {foto.modelo}</Texto>
      <Texto style={estilos.nota}>{tituloFoto(foto.titulo)}</Texto>
      <Texto>Foto: {foto.autor} · {foto.licencia}</Texto>
      {tienePintura(foto.archivo) && <Texto style={estilos.nota}>Incluye variantes con pintura simulada por Garage Spaceboard.</Texto>}
      {"placaAnonimizada" in foto && <Texto style={estilos.nota}>Placa anonimizada por Garage Spaceboard.</Texto>}
      <View style={{ flexDirection: "row", gap: 20 }}>
        <Enlace rotulo="Ver en Commons" nombre={`Ver ficha de ${foto.marca} ${foto.modelo}`} alPulsar={() => abrir(foto.ficha)} />
        <Enlace rotulo={`Licencia ${foto.licencia}`} nombre={`Licencia ${foto.licencia} de ${foto.marca} ${foto.modelo}`} alPulsar={() => abrir(foto.licenciaUrl)} />
      </View>
    </View>)}
  </Pantalla>;
}
