import { Bell } from "lucide-react-native";
import { Pantalla, Texto, estilos, tonos } from "../../visual";

export default function Recordatorios() {
  return (
    <Pantalla>
      <Texto accessibilityRole="header" style={estilos.titulo}>Recordatorios</Texto>
      <Bell color={tonos.enlace} size={44} />
      <Texto style={estilos.bajada}>Los recordatorios aún están en preparación.</Texto>
    </Pantalla>
  );
}
