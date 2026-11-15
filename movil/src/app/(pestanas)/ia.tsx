import { MessageCircle } from "lucide-react-native";
import { Pantalla, Texto, Universo, estilos, tonos } from "../../visual";

export default function IA() {
  return (
    <Pantalla flotante>
      <Universo nombre="ia" titulo="IA" bajada="Pregúntale a tu garaje. El asistente aún no está disponible.">
        <MessageCircle color={tonos.universos.ia.sobre} size={44} />
      </Universo>
    </Pantalla>
  );
}
