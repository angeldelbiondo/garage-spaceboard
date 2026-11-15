import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { cantidad, guardarAviso, hoyLocal, odometroActual, type Carro } from "../datos/bitacora";
import { useGaraje } from "../garaje-contexto";
import { Campo, Editor, EstadoLectura, Fecha, Opcion, useLectura } from "../garaje-ui";
import { Pantalla, Texto, estilos } from "../visual";

const frecuencias = { fecha: "Cada ciertos días", km: "Cada ciertos km", ambos: "Días o km", unico: "Una sola vez" } as const;
type Frecuencia = keyof typeof frecuencias;

export default function RutaAviso() {
  const { carroId } = useLocalSearchParams<{ carroId: string }>();
  const db = useSQLiteContext();
  const { carros, cargando, fallo, recargar } = useGaraje();
  const carro = carros.find((item) => item.id === carroId);
  const leer = useCallback(() => odometroActual(db, carroId), [db, carroId]);
  const lectura = useLectura(leer);
  if (cargando || fallo || lectura.datos === undefined) return <Pantalla completa>
    <EstadoLectura fallo={fallo || lectura.fallo} reintentar={fallo ? () => void recargar() : lectura.reintentar} />
  </Pantalla>;
  if (!carro) return <Pantalla completa><Texto style={estilos.aviso}>Este carro ya no está en tu garaje.</Texto></Pantalla>;
  return <NuevoAviso key={carro.id} carro={carro} km={lectura.datos} />;
}

function NuevoAviso({ carro, km }: { carro: Carro; km: number | null }) {
  const db = useSQLiteContext();
  const [id] = useState(randomUUID);
  const [titulo, cambiarTitulo] = useState("");
  const [fechaBase] = useState(hoyLocal);
  const [fecha, cambiarFecha] = useState(fechaBase);
  const [dias, cambiarDias] = useState("");
  const [intervalo, cambiarIntervalo] = useState("");
  const [desdeKm, cambiarDesdeKm] = useState(km?.toString() ?? "");
  const [modo, cambiarModo] = useState<Frecuencia>("fecha");
  const usaKm = modo === "km" || modo === "ambos";
  const usaDias = modo === "fecha" || modo === "ambos";

  return (
    <Editor titulo="Nuevo recordatorio" subtitulo={carro.apodo} destino="/recordatorios"
      sucio={Boolean(titulo || dias || intervalo || fecha !== fechaBase || modo !== "fecha" || desdeKm !== (km?.toString() ?? ""))}
      guardar={async () => {
        if (usaDias && !dias.trim()) throw new Error("Escribe cada cuántos días quieres recordarlo.");
        if (usaKm && !intervalo.trim()) throw new Error("Escribe cada cuántos km quieres recordarlo.");
        await guardarAviso(db, { id, carroId: carro.id, titulo, fecha: modo === "km" ? fechaBase : fecha,
          cadaDias: usaDias ? cantidad(dias) : null, cadaKm: usaKm ? cantidad(intervalo) : null,
          desdeKm: usaKm ? cantidad(desdeKm) : null });
        return { titulo: "¡Recordatorio creado!", detalle: `Lo encuentras en Recordatorios de ${carro.apodo}.` };
      }}>
      <Campo etiqueta="¿Qué quieres recordar?" valor={titulo} cambiar={cambiarTitulo} maximo={60} />
      <Texto style={estilos.subtitulo}>¿Cuándo te toca?</Texto>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(Object.keys(frecuencias) as Frecuencia[]).map((valor) => <Opcion key={valor} rotulo={frecuencias[valor]}
          activa={modo === valor} cambiar={() => cambiarModo(valor)} />)}
      </View>
      {modo !== "km" && <Fecha etiqueta={modo === "unico" ? "Fecha de vencimiento (AAAA-MM-DD)" : "Fecha de partida (AAAA-MM-DD)"}
        valor={fecha} cambiar={cambiarFecha} />}
      {usaDias && <Campo etiqueta="Cada cuántos días" modo="numeric" valor={dias} cambiar={cambiarDias} />}
      {usaKm && <>
        <Campo etiqueta="Cada cuántos km" modo="numeric" valor={intervalo} cambiar={cambiarIntervalo} />
        <Campo etiqueta="Kilometraje de partida" modo="numeric" valor={desdeKm} cambiar={cambiarDesdeKm} />
      </>}
      {modo === "ambos" && <Texto style={estilos.nota}>Se marca «Ya toca» al alcanzar el primero de los dos límites.</Texto>}
    </Editor>
  );
}
