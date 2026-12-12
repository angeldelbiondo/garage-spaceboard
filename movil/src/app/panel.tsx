import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Linking, View } from "react-native";
import { dinero, fechaLegible, leerAvisos, leerEventos, tiposEvento, type TipoEvento } from "../datos/bitacora";
import { kilometrosPorLitro, litrosPorCien, referenciaDe } from "../datos/consumo";
import { consumoDelCarro, costoPorKm, gastoDelMes, kmEstimado, proximoVencimiento } from "../datos/panel";
import { leerViajesDelCarro } from "../rutas/datos";
import { recorridosDe } from "../rutas/semanal";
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
  const [errorFuente, ponerErrorFuente] = useState("");
  const carro = carros.find((c) => c.id === carroId);
  const leer = useCallback(async () => {
    const [eventos, avisos, viajes] = await Promise.all([leerEventos(db, carroId), leerAvisos(db, carroId), leerViajesDelCarro(db, carroId)]);
    return { eventos, avisos, viajes };
  }, [db, carroId]);
  const { datos, fallo, reintentar } = useLectura(leer);
  const registrar = (tipo: TipoEvento, avisoId?: string) => router.push({ pathname: "/evento", params: { carroId, tipo, avisoId } });
  const titulo = titulos[dato as keyof typeof titulos];
  const odometro = datos ? kmEstimado(datos.eventos, recorridosDe(datos.viajes)) : null;
  const km = odometro?.km ?? null;
  const aprox = odometro?.estimado ? "≈ " : "";
  const gasto = datos ? gastoDelMes(datos.eventos) : null;
  const consumo = datos && carro ? consumoDelCarro(datos.eventos, carro) : null;
  const costoKm = datos && carro ? costoPorKm(datos.eventos, carro) : null;
  const referencia = carro ? referenciaDe(carro) : null;
  const proximo = datos ? proximoVencimiento(datos.avisos, datos.eventos, undefined, km) : null;
  return <Pantalla completa pie={<Boton titulo="Volver al garaje" secundario alPulsar={() => router.dismissTo("/")} />}>
    {!carro || !titulo ? <Texto style={estilos.aviso}>Este detalle ya no está disponible. Vuelve a tu garaje.</Texto> : <>
      <Universo nombre={dato === "servicio" ? "recordatorios" : dato === "consumo" || dato === "km" ? "rutas" : "garaje"} titulo={titulo} bajada={carro.apodo} />
      {!datos ? <EstadoLectura fallo={fallo} reintentar={reintentar} /> : <>
        {dato === "km" && <>
          <Texto style={estilos.titulo}>{km === null ? "Falta tu primera lectura" : `${aprox}${numero.format(km)} km`}</Texto>
          <Texto style={estilos.bajada}>{odometro?.estimado && odometro.lectura
            ? `Última lectura: ${numero.format(odometro.lectura.km)} km el ${fechaLegible(odometro.lectura.fecha)}. Sumamos ${numero.format(odometro.extraKm)} km de ${odometro.viajes} ${odometro.viajes === 1 ? "viaje" : "viajes"} de Rutas confirmados para este carro después de ese día. Es un estimado: anota los km del tablero para corregirlo.`
            : "Es la lectura más alta que registraste hasta hoy."}</Texto>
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
          {proximo?.vence.km != null && <Texto>{numero.format(proximo.vence.km)} km en el tablero · {proximo.faltanKm === null ? "anota los km para ver cuánto falta" : proximo.faltanKm <= 0 ? aprox ? "ya toca según tus viajes (estimado)" : "ya toca" : `faltan ${aprox}${numero.format(proximo.faltanKm)} km${aprox ? " (estimado)" : ""}`}</Texto>}
          {proximo?.vence.fecha && <Texto>{fechaLegible(proximo.vence.fecha)} · {proximo.faltanDias! <= 0 ? "ya toca" : `faltan ${proximo.faltanDias} días`}</Texto>}
          <Texto style={estilos.nota}>{proximo?.progreso != null ? `Progreso del intervalo: ${Math.round(proximo.progreso * 100)}%.` : "El anillo se llena cuando hay un intervalo y una lectura suficientes."} No enviamos notificaciones todavía.</Texto>
          {proximo && <Boton titulo="Registrar este servicio" alPulsar={() => registrar("mantenimiento", proximo.aviso.id)} />}
          <Boton titulo={proximo ? "Ver todos los recordatorios" : "Crear recordatorio"} secundario alPulsar={() => proximo ? router.dismissTo("/recordatorios") : router.push({ pathname: "/aviso", params: { carroId } })} />
        </>}
        {dato === "consumo" && <>
          <Texto style={estilos.titulo}>{consumo ? litrosPorCien(consumo.valor) : carro.combustible === "electrico" ? "Tu carro es eléctrico" : "Todavía no hay un dato de consumo"}</Texto>
          {consumo && <Texto style={estilos.subtitulo}>{kilometrosPorLitro(consumo.valor)} · {consumo.etiqueta === "medido" ? "Medido en tus cargas" : "Estimado de la versión"}</Texto>}
          {costoKm && <Texto style={estilos.subtitulo}>{`Cada km te cuesta ≈ $${(costoKm.centavosKm / 100).toFixed(2)} en combustible`}</Texto>}
          {costoKm && <Texto style={estilos.bajada}>{`Con el precio de tu carga del ${fechaLegible(costoKm.fecha)}: $${(costoKm.precioLitro / 100).toFixed(2)} por litro.`}</Texto>}
          {carro.combustible === "electrico" ? <Texto style={estilos.bajada}>El consumo de un carro eléctrico se expresa en energía, por ejemplo en kWh/100 km.</Texto> : <>
            {consumo?.etiqueta === "medido" && <Texto style={estilos.bajada}>Último tramo medido de lleno a lleno, del {fechaLegible(consumo.desde)} al {fechaLegible(consumo.hasta)}. Incluye los litros de las cargas parciales entre los dos llenos.</Texto>}
            {carro.combustible === "hibrido" && <Texto style={estilos.nota}>Estas cifras corresponden al combustible líquido. Si tu híbrido se enchufa, la medición incluye la distancia recorrida con electricidad, pero no la energía de las recargas.</Texto>}
            {referencia && <>
              <Texto style={estilos.bajada}>{consumo?.etiqueta === "medido" ? `Referencia estimada de la versión · ${litrosPorCien(100 / referencia.litrosCienKm)}` : "El consumo real depende de cómo y dónde manejas."}</Texto>
              <Texto>{referencia.marca} {referencia.modelo} {referencia.anio} · {referencia.version} · {referencia.mercado}</Texto>
              <Texto style={estilos.nota}>Ciclo {referencia.ciclo}</Texto>
              <Boton titulo={`Ver fuente · ${referencia.fuente}`} secundario alPulsar={() => {
                ponerErrorFuente("");
                void Linking.openURL(referencia.url).catch(() => ponerErrorFuente("No pudimos abrir la fuente. Vuelve a intentar cuando tengas conexión."));
              }} />
              {!!errorFuente && <Texto accessibilityRole="alert" style={estilos.aviso}>{errorFuente}</Texto>}
            </>}
            {consumo?.etiqueta !== "medido" && <Texto style={estilos.bajada}>Para medirlo, anota los kilómetros del tablero y los litros en dos llenos completos. Marca que llenaste el tanque y anota los litros de cada carga parcial entre ambos.</Texto>}
            <Boton titulo="Registrar carga" alPulsar={() => registrar("combustible")} />
            <Boton titulo={referencia ? "Cambiar referencia" : "Buscar referencia por versión"} secundario
              alPulsar={() => router.push({ pathname: "/carro", params: { id: carroId, seccion: "consumo", origen: "consumo" } })} />
            {datos.eventos.filter((evento) => evento.tipo === "combustible").slice(0, 3).map((evento) => <Fila key={evento.id}
              titulo={`Carga del ${fechaLegible(evento.fecha)}`}
              detalle={evento.litros === null ? "Faltan litros" : evento.odometro === null ? "Faltan kilómetros" : "Ver carga"}
              abrir={() => router.push({ pathname: "/evento", params: { carroId, id: evento.id } })} />)}
          </>}
        </>}
      </>}
    </>}
  </Pantalla>;
}
