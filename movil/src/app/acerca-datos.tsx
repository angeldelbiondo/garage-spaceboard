import { Linking } from "react-native";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Boton, Pantalla, Texto, estilos } from "../visual";

export default function AcercaDatos() {
  const router = useRouter();
  const [error, ponerError] = useState("");
  const [avisos, verAvisos] = useState(false);
  const abrir = (url: string) => { void Linking.openURL(url).catch(() => ponerError("No pudimos abrir el enlace. Puedes volver al alta y continuar sin conexión.")); };
  return <Pantalla completa pie={<Boton titulo="Volver al alta" alPulsar={() => router.back()} />}>
    <Texto accessibilityRole="header" style={estilos.titulo}>Acerca de los datos</Texto>
    <Texto>Datos de vehículos por VehiclesDB (vehiclesdb.com), bajo Creative Commons Atribución 4.0, combinados con Wikidata, bajo CC0.</Texto>
    <Texto style={estilos.bajada}>Unimos los nombres y alias, quitamos duplicados y filtramos autos. VehiclesDB aporta formas y orden por popularidad en sus registros internacionales; no es un ranking de Panamá.</Texto>
    <Texto style={estilos.bajada}>El catálogo puede tener errores o faltar modelos. Puedes escribir el tuyo y cambiar su forma. Las ilustraciones son propias y representan una carrocería, no un modelo exacto. Los años son orientativos: confírmalos en tu registro.</Texto>
    <Boton titulo="VehiclesDB · fuente y autores" secundario alPulsar={() => abrir("https://vehiclesdb.com")} />
    <Boton titulo="Licencia CC BY 4.0" secundario alPulsar={() => abrir("https://creativecommons.org/licenses/by/4.0/")} />
    <Boton titulo="Wikidata · CC0" secundario alPulsar={() => abrir("https://www.wikidata.org/wiki/Wikidata:Licensing")} />
    <Boton titulo={avisos ? "Ocultar avisos de las fuentes" : "Ver avisos de las fuentes"} secundario alPulsar={() => verAvisos(!avisos)} />
    {avisos && <Texto style={estilos.nota}>{require("../datos/vehiclesdb-atribucion.json").texto}</Texto>}
    {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
  </Pantalla>;
}
