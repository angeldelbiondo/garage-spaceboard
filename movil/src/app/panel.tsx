import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback } from "react";
import { View } from "react-native";
import { dinero, fechaLegible, leerAvisos, leerEventos, tiposEvento, type TipoEvento } from "../datos/bitacora";
import { consumoDelCarro, gastoDelMes, kmActual, proximoVencimiento } from "../datos/panel";
import { useGaraje } from "../garaje-contexto";
import { Anillo } from "../garaje-graficos";
import { EstadoLectura, Fila, useLectura } from "../garaje-ui";
import { Boton, Pantalla, Texto, Universo, estilos } from "../visual";

const titulos = { km: "Kilometraje actual", servicio: "Próximo servicio", gasto: "Gasto del mes", consumo: "Consumo" };
const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });

export default function DetallePanel() {
  const { carroId, dato } = useLocalSearchParams<{ carroId: string; dato: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const { carros } = useGaraje();
  const carro = carros.find((c) => c.id === carroId);
  const leer = useCallback(async () => {
    const [eventos, avisos] = await Promise.all([leerEventos(db, carroId), leerAvisos(db, carroId)]);
    return { eventos, avisos };
  }, [db, carroId]);
  const { datos, fallo, reintentar } = useLectura(leer);
  const registrar = (tipo: TipoEvento, avisoId?: string) => router.push({ pathname: "/evento", params: { carroId, tipo, avisoId } });
  const titulo = titulos[dato as keyof typeof titulos];
  const km = datos ? kmActual(datos.eventos) : null;
  const gasto = datos ? gastoDelMes(datos.eventos) : null;
  const consumo = datos && carro ? consumoDelCarro(datos.eventos, carro.kmLitroEstimado) : null;
  const proximo = datos ? proximoVencimiento(datos.avisos, datos.eventos) : null;
  return <Pantalla completa pie={<Boton titulo="Volver al garaje" secundario alPulsar={() => router.dismissTo("/")} />}>
    {!carro || !titulo ? <Texto style={estilos.aviso}>Este detalle ya no está disponible. Vuelve a tu garaje.</Texto> : <>
      <Universo nombre={dato === "servicio" ? "recordatorios" : dato === "consumo" || dato === "km" ? "rutas" : "garaje"} titulo={titulo} bajada={carro.apodo} />
      {!datos ? <EstadoLectura fallo={fallo} reintentar={reintentar} /> : <>
        {dato === "km" && <>
          <Texto style={estilos.titulo}>{km === null ? "Falta tu primera lectura" : `${numero.format(km)} km`}</Texto>
          <Texto style={estilos.bajada}>Es la lectura más alta que registraste hasta hoy. Los viajes de Rutas aún no se suman al tablero de este carro.</Texto>
          <Boton titulo="Anotar km" alPulsar={() => registrar("odometro")} />
          {datos.eventos.filter((e) => e.odometro !== null).map((e) => <Fila key={e.id} titulo={`${numero.format(e.odometro!)} km`} detalle={`${fechaLegible(e.fecha)} · ${tiposEvento[e.tipo]}`}
            abrir={() => router.push({ pathname: "/evento", params: { carroId, id: e.id } })} />)}
        </>}
        {dato === "gasto" && <>
          <Texto style={estilos.titulo}>{gasto?.centavos == null ? "Registra tu primer gasto" : dinero(gasto.centavos)}</Texto>
          <Texto style={estilos.bajada}>Suma de los montos guardados este mes hasta hoy. Los trabajos de un mismo servicio se cuentan una sola vez.</Texto>
          {gasto?.parcial && <Texto style={estilos.bajada}>Resultado parcial: hay cargas o trabajos sin monto. Ábrelos en tu línea de tiempo para completarlos.</Texto>}
          {gasto?.eventos.map((e) => <Fila key={e.id} titulo={`${e.titulo ?? tiposEvento[e.tipo]} · ${dinero(e.costo!)}`} detalle={fechaLegible(e.fecha)}
            abrir={() => router.push({ pathname: "/evento", params: { carroId, id: e.id } })} />)}
          <Boton titulo="Registrar gasto de servicio" alPulsar={() => registrar("mantenimiento")} />
          {carro.combustible !== "electrico" && <Boton titulo="Registrar carga" secundario alPulsar={() => registrar("combustible")} />}
        </>}
        {dato === "servicio" && <>
          <View style={{ alignItems: "center" }}><Anillo progreso={proximo?.progreso ?? null} /></View>
          <Texto style={estilos.subtitulo}>{proximo?.aviso.titulo ?? "¿Qué le toca a tu carro?"}</Texto>
          <Texto style={estilos.bajada}>{proximo ? proximo.vencido ? "Ya llegó a una de las metas de tu recordatorio." : "Se cumple al llegar a cualquiera de estas metas." : "Crea un recordatorio con el intervalo que indique tu manual o tu taller."}</Texto>
          {proximo?.vence.km != null && <Texto>{numero.format(proximo.vence.km)} km en el tablero · {proximo.faltanKm === null ? "anota los km para ver cuánto falta" : proximo.faltanKm <= 0 ? "ya toca" : `faltan ${numero.format(proximo.faltanKm)} km`}</Texto>}
          {proximo?.vence.fecha && <Texto>{fechaLegible(proximo.vence.fecha)} · {proximo.faltanDias! <= 0 ? "ya toca" : `faltan ${proximo.faltanDias} días`}</Texto>}
          <Texto style={estilos.nota}>{proximo?.progreso != null ? `Progreso del intervalo: ${Math.round(proximo.progreso * 100)}%.` : "El anillo se llena cuando hay un intervalo y una lectura suficientes."} No enviamos notificaciones todavía.</Texto>
          {proximo && <Boton titulo="Registrar este servicio" alPulsar={() => registrar("mantenimiento", proximo.aviso.id)} />}
          <Boton titulo={proximo ? "Ver todos los recordatorios" : "Crear recordatorio"} secundario alPulsar={() => proximo ? router.dismissTo("/recordatorios") : router.push({ pathname: "/aviso", params: { carroId } })} />
        </>}
        {dato === "consumo" && <>
          <Texto style={estilos.titulo}>{consumo ? `${numero.format(consumo.valor)} km/L` : carro.combustible === "electrico" ? "Tu carro es eléctrico" : "Faltan dos llenos completos"}</Texto>
          <Texto style={estilos.subtitulo}>{consumo?.etiqueta ?? "Sin medición todavía"}</Texto>
          <Texto style={estilos.bajada}>{consumo?.etiqueta === "medido" ? `Último tramo de lleno a lleno: ${fechaLegible(consumo.desde!)} a ${fechaLegible(consumo.hasta!)}. Dividimos los km recorridos entre los litros cargados, incluidos los llenos parciales del tramo.`
            : consumo?.etiqueta === "estimado" ? "Es la estimación guardada para este carro. No es una medición de tus cargas."
            : carro.combustible === "electrico" ? "El consumo en km/L no aplica a un carro eléctrico." : "En cada carga, abre Litros y kilometraje, anota ambos y marca si llenaste el tanque. Necesitamos dos llenos con lecturas crecientes y los litros de cada carga intermedia."}</Texto>
          {carro.combustible !== "electrico" && <Boton titulo="Registrar carga" alPulsar={() => registrar("combustible")} />}
        </>}
      </>}
    </>}
  </Pantalla>;
}
