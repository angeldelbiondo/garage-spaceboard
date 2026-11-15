import { MessageCircle } from "lucide-react-native";
import { Pantalla, Texto, estilos, tonos } from "../../visual";

export default function IA() {
  return (
    <Pantalla flotante>
      <Texto accessibilityRole="header" style={estilos.titulo}>IA</Texto>
      <MessageCircle color={tonos.enlace} size={44} />
      <Texto style={estilos.bajada}>El asistente del garaje aún no está disponible.</Texto>
    </Pantalla>
  );
}
