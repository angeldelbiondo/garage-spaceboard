import { useRouter } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { CircleDollarSign, Fuel, Gauge, Wrench, TriangleAlert, StickyNote, ChevronRight, Bell } from "lucide-react-native";
import { CarroIlustrado } from "../../carro-ilustrado";
import { combustibles, dinero, fechaLegible, leerAvisos, leerEventos, tiposEvento, type Carro, type TipoEvento } from "../../datos/bitacora";
import { consumoDelCarro, gastoDelMes, grupoFecha, kmActual, proximoVencimiento } from "../../datos/panel";
import { nombreSugerido } from "../../datos/vehiculos";
import { AccionIlustrada, Anillo, EscenaCarro } from "../../garaje-graficos";
import { useGaraje } from "../../garaje-contexto";
import { EstadoLectura, Fila, SelectorCarro, useLectura } from "../../garaje-ui";
import { Boton, Pantalla, Texto, Universo, crearEstilos, estilos, tonos, universoDe } from "../../visual";

const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });
const iconos = { combustible: Fuel, odometro: Gauge, mantenimiento: Wrench, reparacion: Wrench, falla: TriangleAlert, nota: StickyNote };

export default function Garaje() {
  const router = useRouter();
  const visible = useIsFocused();
  const { activo, cargando, fallo, recargar } = useGaraje();
  if (!visible) return null;
  return <Pantalla flotante>
    {cargando || fallo ? <EstadoLectura fallo={fallo} reintentar={() => void recargar()} /> : activo ? <Historial key={activo.id} carro={activo} /> : <>
      <Universo nombre="garaje" titulo="Mi garaje" bajada="Tu carro, lo que le haces y lo que le toca." />
      <View style={local.vacio}><CarroIlustrado carroceria="hatchback" color="azul" tamano={260} /></View>
      <Texto style={estilos.subtitulo}>Aquí empieza su historia</Texto>
      <Texto style={estilos.bajada}>Elige tu carro y su color. Cada carga y servicio que registres tendrá su lugar aquí.</Texto>
      <Boton titulo="Agregar primer carro" alPulsar={() => router.push("/carro")} />
    </>}
  </Pantalla>;
}

function Historial({ carro }: { carro: Carro }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const { carros } = useGaraje();
  const leer = useCallback(async () => {
    const [eventos, avisos] = await Promise.all([leerEventos(db, carro.id), leerAvisos(db, carro.id)]);
    return { eventos, avisos };
  }, [db, carro.id]);
  const { datos, fallo, reintentar } = useLectura(leer);
  const [extras, mostrarExtras] = useState(false);
  const marcaModelo = nombreSugerido(carro.marca, carro.modelo);
  const detalle = [marcaModelo === carro.apodo ? null : marcaModelo, carro.anio,
    carro.motor ?? (carro.combustible === "gasolina" ? null : combustibles[carro.combustible])].filter(Boolean).join(" · ");
  const registrar = (tipo: TipoEvento) => router.push({ pathname: "/evento", params: { carroId: carro.id, tipo } });
  const panel = (dato: string) => router.push({ pathname: "/panel", params: { carroId: carro.id, dato } });
  const km = datos ? kmActual(datos.eventos) : null;
  const gasto = datos ? gastoDelMes(datos.eventos) : null;
  const consumo = datos ? consumoDelCarro(datos.eventos, carro.kmLitroEstimado) : null;
  const proximo = datos ? proximoVencimiento(datos.avisos, datos.eventos) : null;
  const plazo = proximo ? [proximo.faltanKm !== null ? `${numero.format(Math.max(0, proximo.faltanKm))} km` : null,
    proximo.faltanDias !== null ? `${Math.max(0, proximo.faltanDias)} días` : null].filter(Boolean).join(" o ") : "";
  const tieneCarga = datos?.eventos.some((e) => e.tipo === "combustible");
  return <>
    <Texto accessibilityRole="header" style={[estilos.titulo, { color: tonos.universos.garaje.tinta }]}>Mi garaje</Texto>
    {carros.length > 1 && <SelectorCarro />}
    <View style={local.protagonista}>
      <View style={local.identidad}><Texto style={estilos.subtitulo}>{carro.apodo}</Texto>
        {!!detalle && <Texto style={estilos.nota}>{detalle}</Texto>}
      </View>
      <EscenaCarro carro={carro} />
      <View style={local.gestion}>
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/carro", params: { id: carro.id } })} style={local.enlace}><Texto style={local.rotulo}>Editar carro</Texto></Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push("/carro")} style={local.enlace}><Texto style={local.rotulo}>Agregar carro</Texto></Pressable>
      </View>
    </View>
    {!carro.carroceria && <Texto style={estilos.nota}>Ilustración de referencia. Elige su forma en Editar carro.</Texto>}
    {datos === undefined ? <EstadoLectura fallo={fallo} reintentar={reintentar} /> : <>
      <View testID="panel-garaje" style={local.bento}>
        <Dato sinDato={km === null} titulo="Kilometraje actual" valor={km !== null ? `${numero.format(km)} km` : "Anota los km"} detalle={km !== null ? "Lectura del tablero" : "Para saber qué le toca"} abrir={() => panel("km")} icono={<Gauge color={tonos.odometro} size={24} />} />
        <Dato sinDato={!proximo} titulo="Próximo servicio" valor={proximo ? proximo.vencido ? "Ya toca" : plazo || "Actualiza los km" : "Crea un recordatorio"}
          detalle={proximo?.aviso.titulo ?? "Según tu manual o taller"} abrir={() => panel("servicio")} icono={<Anillo progreso={proximo?.progreso ?? null} />} />
        <Dato sinDato={gasto?.centavos == null} titulo="Gasto del mes" valor={gasto?.centavos != null ? dinero(gasto.centavos) : "Registra un gasto"}
          detalle={gasto?.parcial ? "Parcial · faltan montos" : "Cargas y trabajos registrados"} abrir={() => panel("gasto")} icono={<CircleDollarSign color={tonos.universos.garaje.tinta} size={24} />} />
        <Dato sinDato={!consumo} titulo="Consumo" valor={consumo ? `${numero.format(consumo.valor)} km/L` : carro.combustible === "electrico" ? "Carro eléctrico" : "Completa dos llenos"}
          detalle={consumo ? consumo.etiqueta : carro.combustible === "electrico" ? "No usa combustible" : "Con litros y km del tablero"} abrir={() => panel("consumo")} icono={<Fuel color={tonos.combustible} size={24} />} />
      </View>
      <View testID="te-toca" style={local.siguiente}>
        <View style={local.fila}><Bell color={tonos.universos.recordatorios.tinta} size={24} /><Texto accessibilityRole="header" style={estilos.subtitulo}>Te toca…</Texto></View>
        <Texto style={estilos.subtitulo}>{proximo?.aviso.titulo ?? (tieneCarga ? "Planear el próximo cuidado" : carro.combustible === "electrico" ? "Anotar los km de hoy" : "Registrar tu primera carga")}</Texto>
        <Texto style={estilos.bajada}>{proximo ? proximo.vencido ? "Tu recordatorio ya llegó a su meta. Revisa qué hace falta." : plazo ? `Faltan ${plazo}.${proximo.faltanKm !== null && proximo.faltanDias !== null ? " Lo que ocurra primero." : ""}` : "Anota los km para ver cuánto falta." : "Un registro a la vez, el historial se vuelve tuyo."}</Texto>
        <Boton titulo={proximo ? "Ver recordatorio" : tieneCarga ? "Crear recordatorio" : carro.combustible === "electrico" ? "Anotar km" : "Registrar carga"}
          alPulsar={() => proximo ? panel("servicio") : tieneCarga ? router.push({ pathname: "/aviso", params: { carroId: carro.id } }) : registrar(carro.combustible === "electrico" ? "odometro" : "combustible")} />
      </View>
      <Texto accessibilityRole="header" style={estilos.subtitulo}>Dale seguimiento</Texto>
      <View style={local.rapidos}>{([ ["combustible", "Cargar combustible"], ["odometro", "Anotar km"], ["mantenimiento", "Servicio"] ] as const).filter(([tipo]) => tipo !== "combustible" || carro.combustible !== "electrico").map(([tipo, titulo]) => <Pressable key={tipo} accessibilityRole="button" accessibilityLabel={titulo}
        onPress={() => registrar(tipo)} style={local.rapido}>
        <AccionIlustrada tipo={tipo} tamano={60} /><Texto style={local.rotulo}>{titulo}</Texto>
      </Pressable>)}</View>
      <Texto accessibilityRole="header" style={estilos.subtitulo}>Línea de tiempo</Texto>
      {!datos.eventos.length && <Texto style={estilos.bajada}>Aquí verás lo que le haces a {carro.apodo}. Empieza con una carga, un servicio o los km de hoy.</Texto>}
      {datos.eventos.map((evento, i, lista) => {
        const grupo = grupoFecha(evento.fecha);
        const Icono = iconos[evento.tipo];
        const u = tonos.universos[universoDe[evento.tipo]];
        return <View key={evento.id} style={{ gap: 8 }}>
          {(i === 0 || grupo !== grupoFecha(lista[i - 1].fecha)) && <Texto accessibilityRole="header" style={local.fecha}>{grupo}</Texto>}
          <View style={local.fila}>
            <View style={[local.icono, { backgroundColor: u.suave }]}><Icono color={u.tinta} size={23} /></View>
            <View style={{ flex: 1 }}><Fila titulo={evento.titulo ?? tiposEvento[evento.tipo]}
              detalle={[evento.titulo ? tiposEvento[evento.tipo] : null, fechaLegible(evento.fecha), evento.odometro === null ? null : numero.format(evento.odometro) + " km", evento.costo === null ? null : dinero(evento.costo)].filter(Boolean).join(" · ")}
              abrir={() => router.push({ pathname: "/evento", params: { id: evento.id, carroId: carro.id } })} /></View>
          </View>
        </View>;
      })}
    </>}
    <Boton titulo={extras ? "Ocultar opciones de la línea de tiempo" : "Anotar falla o nota"} secundario alPulsar={() => mostrarExtras(!extras)} />
    {extras && <View style={local.gestion}><Boton titulo="Anotar falla" secundario alPulsar={() => registrar("falla")} /><Boton titulo="Agregar nota" secundario alPulsar={() => registrar("nota")} /></View>}
  </>;
}

function Dato({ titulo, valor, detalle, icono, abrir, sinDato }: { titulo: string; valor: string; detalle: string; icono: ReactNode; abrir: () => void; sinDato: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${titulo}: ${valor}. ${detalle}`} onPress={abrir} style={local.dato}>
    <View style={local.fila}>{icono}<ChevronRight color={tonos.secundario} size={17} /></View>
    <Texto style={estilos.nota}>{titulo}</Texto><Texto style={[local.valor, sinDato && local.sinDato]}>{valor}</Texto><Texto style={estilos.nota}>{detalle}</Texto>
  </Pressable>;
}

const local = crearEstilos(() => ({
  protagonista: { borderRadius: 26, overflow: "hidden", backgroundColor: tonos.universos.garaje.suave },
  identidad: { paddingHorizontal: 18, paddingTop: 18, gap: 3 },
  gestion: { flexDirection: "row", flexWrap: "wrap", gap: 12, paddingHorizontal: 16 },
  enlace: { minHeight: 48, justifyContent: "center", paddingHorizontal: 4 },
  rotulo: { fontWeight: "800", fontSize: 14, flexShrink: 1 },
  vacio: { alignItems: "center" },
  bento: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  dato: { flexGrow: 1, flexBasis: "46%", minWidth: 120, padding: 14, gap: 7, borderRadius: 22, backgroundColor: tonos.suave },
  valor: { fontSize: 22, lineHeight: 27, fontWeight: "900", fontVariant: ["tabular-nums"] },
  sinDato: { fontSize: 17, lineHeight: 22, fontWeight: "800" },
  siguiente: { padding: 18, gap: 12, borderWidth: 2, borderColor: tonos.universos.recordatorios.tinta, borderRadius: 24 },
  fila: { flexDirection: "row", alignItems: "center", gap: 10 },
  rapidos: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  rapido: { flex: 1, minWidth: 76, alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 6, borderWidth: 1, borderBottomWidth: 3, borderColor: tonos.linea, borderRadius: 18 },
  icono: { width: 44, height: 44, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  fecha: { color: tonos.secundario, fontSize: 15, fontWeight: "800", marginTop: 8 },
}));
