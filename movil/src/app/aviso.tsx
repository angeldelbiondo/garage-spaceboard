import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { cantidadSegura, fechaLegible, guardarAviso, hoyLocal, odometroActual, type Carro } from "../datos/bitacora";
import { proximoAviso } from "../datos/garaje";
import { useGaraje } from "../garaje-contexto";
import { Campo, Cuando, Editor, EstadoLectura, Opcion, Opciones, useLectura } from "../garaje-ui";
import { Boton, Pantalla, Texto, estilos } from "../visual";

/*
 * Un recordatorio se piensa en meses y km, no en días. Los intervalos no se sugieren: dependen del
 * manual de cada carro (regla del proyecto: intervalos reales solo con fuente verificable).
 */
const sugerencias = ["Cambio de aceite", "Revisar el aire de las llantas", "Rotación de llantas", "Renovar la placa", "Revisado vehicular", "Pagar el seguro"];
const frecuencias = { unico: "Una sola vez", tiempo: "Cada cierto tiempo", km: "Cada ciertos km", ambos: "Tiempo o km, lo que llegue primero" } as const;
type Frecuencia = keyof typeof frecuencias;
const periodos = [[30, "Cada mes"], [90, "Cada 3 meses"], [180, "Cada 6 meses"], [365, "Cada año"]] as const;
const distancias = [1000, 5000, 10000] as const;
const numero = new Intl.NumberFormat("es-PA");

export default function RutaAviso() {
  const { carroId } = useLocalSearchParams<{ carroId: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const { carros, cargando, fallo, recargar } = useGaraje();
  const carro = carros.find((item) => item.id === carroId);
  const leer = useCallback(() => odometroActual(db, carroId), [db, carroId]);
  const lectura = useLectura(leer);
  if (cargando || fallo || lectura.datos === undefined) return <Pantalla completa>
    <EstadoLectura fallo={fallo || lectura.fallo} reintentar={fallo ? () => void recargar() : lectura.reintentar} />
  </Pantalla>;
  if (!carro) return <Pantalla completa>
    <Texto style={estilos.aviso}>Este carro ya no está en tu garaje.</Texto>
    <Boton titulo="Volver al garaje" alPulsar={() => router.dismissTo("/")} />
  </Pantalla>;
  return <NuevoAviso key={carro.id} carro={carro} km={lectura.datos} />;
}

function NuevoAviso({ carro, km }: { carro: Carro; km: number | null }) {
  const db = useSQLiteContext();
  const [id] = useState(randomUUID);
  const [titulo, cambiarTitulo] = useState("");
  const [modo, cambiarModo] = useState<Frecuencia | null>(null);
  const [desde, cambiarDesde] = useState(hoyLocal);
  const [vence, cambiarVence] = useState("");
  const [dias, cambiarDias] = useState<number | null>(null);
  const [diasPropios, escribirDias] = useState<string | null>(null);
  const [cadaKm, cambiarCadaKm] = useState<number | null>(null);
  const [kmPropios, escribirKm] = useState<string | null>(null);
  const [desdeKm, cambiarDesdeKm] = useState(km?.toString() ?? "");
  const usaTiempo = modo === "tiempo" || modo === "ambos";
  const usaKm = modo === "km" || modo === "ambos";
  const cadaDias = diasPropios !== null ? cantidadSegura(diasPropios) : dias;
  const intervaloKm = kmPropios !== null ? cantidadSegura(kmPropios) : cadaKm;

  const borrador = {
    cadaDias: usaTiempo ? cadaDias : null, cadaKm: usaKm ? intervaloKm : null,
    fecha: modo === "unico" ? vence : desde, desdeKm: usaKm ? cantidadSegura(desdeKm) : null,
  };
  const listo = modo && borrador.fecha && (!usaTiempo || (cadaDias && cadaDias > 0)) && (!usaKm || (intervaloKm && intervaloKm > 0 && borrador.desdeKm !== null));
  const previa = listo ? proximoAviso(borrador, null) : null;
  const resumen = previa && [
    previa.fecha && `el ${fechaLegible(previa.fecha)}`,
    previa.km != null && `al llegar a ${numero.format(previa.km)} km`,
  ].filter(Boolean).join(" o ");

  return (
    <Editor universo="recordatorios" titulo="Nuevo recordatorio" subtitulo={carro.apodo} destino="/recordatorios" sucio={Boolean(titulo || modo)}
      guardar={async () => {
        if (!modo) throw new Error("Elige cada cuánto te lo recordamos.");
        if (modo === "unico" && !vence) throw new Error("Escribe qué día vence.");
        if (usaTiempo && !(cadaDias && cadaDias > 0)) throw new Error("Elige cada cuánto tiempo.");
        if (usaKm && !(intervaloKm && intervaloKm > 0)) throw new Error("Elige cada cuántos km.");
        await guardarAviso(db, { id, carroId: carro.id, titulo, ...borrador });
        return { titulo: "¡Recordatorio creado!", detalle: `Te avisaremos ${resumen}. Lo ves en Recordatorios de ${carro.apodo}.` };
      }}>
      <Campo etiqueta="¿Qué te recordamos?" valor={titulo} cambiar={cambiarTitulo} maximo={60} />
      <Opciones>
        {sugerencias.map((texto) => <Opcion key={texto} rotulo={texto} activa={titulo === texto} cambiar={() => cambiarTitulo(texto)} />)}
      </Opciones>

      <Texto style={estilos.subtitulo}>¿Cada cuánto?</Texto>
      <Texto style={estilos.nota}>Para el intervalo, guíate por el manual del carro o tu mecánico.</Texto>
      <Opciones>
        {(Object.keys(frecuencias) as Frecuencia[]).map((valor) => <Opcion key={valor} rotulo={frecuencias[valor]}
          activa={modo === valor} cambiar={() => cambiarModo(valor)} />)}
      </Opciones>

      {modo === "unico" && <Cuando etiqueta="¿Qué día vence?" ayuda="Por ejemplo, el vencimiento de la placa o del seguro."
        valor={vence} cambiar={cambiarVence} rapidas={false} />}

      {usaTiempo && <>
        <Texto style={{ fontWeight: "600" }}>¿Cada cuánto tiempo?</Texto>
        <Opciones>
          {periodos.map(([valor, rotulo]) => <Opcion key={valor} rotulo={rotulo} activa={diasPropios === null && dias === valor}
            cambiar={() => { cambiarDias(valor); escribirDias(null); }} />)}
          <Opcion rotulo="Otro" activa={diasPropios !== null} cambiar={() => escribirDias(cadaDias?.toString() ?? "")} />
        </Opciones>
        {diasPropios !== null && <Campo etiqueta="¿Cada cuántos días?" modo="numeric" maximo={5} valor={diasPropios} cambiar={escribirDias} />}
      </>}

      {usaKm && <>
        <Texto style={{ fontWeight: "600" }}>¿Cada cuántos km?</Texto>
        <Opciones>
          {distancias.map((valor) => <Opcion key={valor} rotulo={`${numero.format(valor)} km`} activa={kmPropios === null && cadaKm === valor}
            cambiar={() => { cambiarCadaKm(valor); escribirKm(null); }} />)}
          <Opcion rotulo="Otro" activa={kmPropios !== null} cambiar={() => escribirKm(intervaloKm?.toString() ?? "")} />
        </Opciones>
        {kmPropios !== null && <Campo etiqueta="¿Cada cuántos km?" modo="numeric" maximo={6} valor={kmPropios} cambiar={escribirKm} />}
        <Campo etiqueta="¿Cuántos km tenía la última vez?" modo="numeric" maximo={7} valor={desdeKm} cambiar={cambiarDesdeKm}
          ayuda={km !== null ? `Hoy marca ${numero.format(km)} km. Si lo hiciste hoy, déjalo así; contamos desde ahí.`
            : "Mira el odómetro, detrás del volante. Contamos desde ese número."} />
      </>}

      {usaTiempo && <Cuando etiqueta="¿Cuándo fue la última vez?" ayuda="Contamos el tiempo desde ese día." valor={desde} cambiar={cambiarDesde} />}

      {resumen && <Texto style={estilos.correcto}>Te avisaremos {resumen}{modo === "ambos" ? ", lo que llegue primero" : ""}.</Texto>}
    </Editor>
  );
}
