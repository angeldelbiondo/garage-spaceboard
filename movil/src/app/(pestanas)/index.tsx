import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Boton, Pantalla, Texto, estilos, tonos } from "../../visual";

export default function Garaje() {
  const router = useRouter();
  return (
    <Pantalla>
      <View style={[estilos.tarjeta, { backgroundColor: tonos.suave, borderColor: tonos.suave }]}>
        <Image source={require("../../../assets/carro-naranja.png")} contentFit="contain" style={{ height: 174 }} accessible={false} />
        <Texto accessibilityRole="header" style={estilos.titulo}>Mi garaje</Texto>
      </View>
      <Texto style={estilos.subtitulo}>Cada viaje cuenta</Texto>
      <Texto style={estilos.bajada}>Consulta la distancia, el tiempo y un estimado de lo que gasta tu carro en combustible.</Texto>
      <Boton titulo="Ir a Rutas" alPulsar={() => router.navigate("/rutas")} />
    </Pantalla>
  );
}
