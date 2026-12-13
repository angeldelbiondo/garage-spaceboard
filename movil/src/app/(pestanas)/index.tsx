import { useRouter } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { CircleDollarSign, Fuel, Gauge, ChevronRight, Bell, Plus, Wrench } from "lucide-react-native";
import { EventoFila } from "../../evento-fila";
import { combustibles, dinero, leerAvisos, leerEventos, type Carro, type TipoEvento } from "../../datos/bitacora";
import { fotoModelo } from "../../datos/foto-modelo";
import { consumoDelCarro, costoPorKm, gastoDelMes, grupoFecha, kmEstimado, proximoVencimiento, textoServicio } from "../../datos/panel";
import { leerViajesDelCarro } from "../../rutas/datos";
import { recorridosDe } from "../../rutas/semanal";
import { nombreSugerido } from "../../datos/vehiculos";
import { Anillo, EscenaCarro, SiluetaCarro } from "../../garaje-graficos";
import { useGaraje } from "../../garaje-contexto";
import { EstadoLectura, Fila, SelectorCarro, useLectura } from "../../garaje-ui";
import { Boton, Pantalla, Texto, Universo, crearEstilos, estilos, tonos, type NombreUniverso } from "../../visual";

const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });

export default function Garaje() {
  const router = useRouter();
  const visible = useIsFocused();
  const { activo, cargando, fallo, recargar } = useGaraje();
  if (!visible) return null;
  return <Pantalla flotante>
    {cargando || fallo ? <EstadoLectura fallo={fallo} reintentar={() => void recargar()} /> : activo ? <Historial key={activo.id} carro={activo} /> : <>
      <Universo nombre="garaje" titulo="Mi garaje" bajada="Tu carro, lo que le haces y lo que le toca." />
      <View style={local.vacio}><SiluetaCarro carroceria={null} ancho={280} /></View>
      <Texto style={estilos.subtitulo}>Aquí empieza su historia</Texto>
      <Texto style={estilos.bajada}>Elige tu carro y su color. Cada carga y servicio que registres tendrá su lugar aquí.</Texto>
      <Boton titulo="Agregar primer carro" alPulsar={() => router.push("/carro")} />
    </>}
    {!cargando && !fallo && <Fila titulo="Tus datos" detalle="Guardar y restaurar una copia del garaje" abrir={() => router.push("/tus-datos")} />}
  </Pantalla>;
}

function Historial({ carro }: { carro: Carro }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const { carros } = useGaraje();
  const leer = useCallback(async () => {
    const [eventos, avisos, viajes] = await Promise.all([leerEventos(db, carro.id), leerAvisos(db, carro.id), leerViajesDelCarro(db, carro.id)]);
    return { eventos, avisos, viajes };
  }, [db, carro.id]);
  const { datos, fallo, reintentar } = useLectura(leer);
  const [extras, mostrarExtras] = useState(false);
  const marcaModelo = nombreSugerido(carro.marca, carro.modelo);
  const detalle = [marcaModelo === carro.apodo ? null : marcaModelo, carro.anio,
    carro.motor ?? (carro.combustible === "gasolina" ? null : combustibles[carro.combustible])].filter(Boolean).join(" · ");
  const registrar = (tipo: TipoEvento) => {
    const destino = { pathname: "/evento" as const, params: { carroId: carro.id, tipo } };
    if (tipo === "combustible") router.navigate(destino);
    else router.push(destino);
  };
  const panel = (dato: string) => router.push({ pathname: "/panel", params: { carroId: carro.id, dato } });
  const odometro = datos ? kmEstimado(datos.eventos, recorridosDe(datos.viajes)) : null;
  const km = odometro?.km ?? null;
  const aprox = odometro?.estimado ? "≈ " : "";
  const gasto = datos ? gastoDelMes(datos.eventos) : null;
  const consumo = datos ? consumoDelCarro(datos.eventos, carro) : null;
  const costoKm = datos ? costoPorKm(datos.eventos, carro) : null;
  const proximo = datos ? proximoVencimiento(datos.avisos, datos.eventos, undefined, km) : null;
  const servicio = proximo ? textoServicio(proximo, Boolean(odometro?.estimado)) : null;
  const plazo = servicio?.plazo ?? "";
  const tieneCarga = datos?.eventos.some((e) => e.tipo === "combustible");
  return <>
    <View style={[local.fila, { justifyContent: "space-between" }]}>
      <View style={{ flex: 1 }}><Universo nombre="garaje" titulo="Mi garaje" /></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Agregar carro" hitSlop={8} style={local.control} onPress={() => router.push("/carro")}><Plus color={tonos.texto} size={24} strokeWidth={1.8} /></Pressable>
    </View>
    {carros.length > 1 && <SelectorCarro />}
    <View style={local.protagonista}>
      <View style={local.identidad}><Texto style={estilos.subtitulo}>{carro.apodo}</Texto>
        {!!detalle && <Texto style={estilos.nota}>{detalle}</Texto>}
      </View>
      <EscenaCarro carro={carro} />

    </View>
    {!carro.carroceria && !carro.foto && !fotoModelo(carro.marca, carro.modelo) && <Texto style={estilos.nota}>Ilustración de referencia. Elige su forma en Editar carro.</Texto>}
    {datos === undefined ? <EstadoLectura fallo={fallo} reintentar={reintentar} /> : <>
      <View testID="panel-garaje" style={local.bento}>
        <Dato universo="rutas" titulo="Kilometraje actual" valor={km !== null ? `${aprox}${numero.format(km)}` : "—"} unidad={km !== null ? "km" : undefined} detalle={odometro?.estimado && odometro.lectura ? `Tablero ${numero.format(odometro.lectura.km)} + ${numero.format(odometro.extraKm)} km de viajes` : km !== null ? "Lectura del tablero" : "Anota los km"} abrir={() => panel("km")} icono={<Gauge color={tonos.odometro} size={20} strokeWidth={1.8} />} />
        <Dato universo="recordatorios" titulo="Próximo servicio" valor={servicio ? servicio.estado ?? (plazo || "—") : "—"}
          detalle={proximo?.aviso.titulo ?? "Crea un aviso"} abrir={() => panel("servicio")} icono={<Anillo progreso={proximo?.progreso ?? null} />} />
        <Dato universo="garaje" titulo="Gasto del mes" valor={gasto?.centavos != null ? dinero(gasto.centavos) : "—"}
          detalle={gasto?.centavos == null ? "Anota un gasto" : gasto?.parcial ? "Parcial · faltan montos" : "Cargas y trabajos"} abrir={() => panel("gasto")} icono={<CircleDollarSign color={tonos.universos.garaje.tinta} size={20} strokeWidth={1.8} />} />
        <Dato universo="rutas" titulo="Consumo" valor={consumo ? numero.format(100 / consumo.valor) : "—"} unidad={consumo ? "L/100 km" : undefined}
          detalle={costoKm ? `≈ $${(costoKm.centavosKm / 100).toFixed(2)} por km · ${costoKm.etiqueta === "medido" ? "medido" : "estimado"}` : consumo?.etiqueta === "medido" ? "Medido en tus cargas" : consumo ? "Estimado de la versión" : carro.combustible === "electrico" ? "Carro eléctrico" : "Ver cómo medirlo"} abrir={() => panel("consumo")} icono={<Fuel color={tonos.combustible} size={20} strokeWidth={1.8} />} />
      </View>
      <View testID="te-toca" style={local.siguiente}>
        <View style={local.fila}><Bell color={tonos.universos.recordatorios.tinta} size={20} strokeWidth={1.8} /><Texto accessibilityRole="header" style={estilos.subtitulo}>Te toca…</Texto></View>
        <Texto style={estilos.subtitulo}>{proximo?.aviso.titulo ?? (tieneCarga ? "Planear el próximo cuidado" : carro.combustible === "electrico" ? "Anotar los km de hoy" : "Registrar tu primera carga")}</Texto>
        <Texto style={estilos.bajada}>{proximo ? proximo.vencido ? servicio?.estado === "Ya toca (estimado)" ? "Con tus viajes, ya habría llegado a su meta. Anota los km del tablero para confirmarlo." : "Tu recordatorio ya llegó a su meta. Revisa qué hace falta." : plazo ? `Faltan ${plazo}.${proximo.faltanKm !== null && proximo.faltanDias !== null ? " Lo que ocurra primero." : ""}` : "Anota los km para ver cuánto falta." : "Un registro a la vez, el historial se vuelve tuyo."}</Texto>
        <Boton titulo={proximo ? "Ver recordatorio" : tieneCarga ? "Crear recordatorio" : carro.combustible === "electrico" ? "Anotar km" : "Registrar carga"}
          alPulsar={() => proximo ? panel("servicio") : tieneCarga ? router.push({ pathname: "/aviso", params: { carroId: carro.id } }) : registrar(carro.combustible === "electrico" ? "odometro" : "combustible")} />
      </View>
      <Texto accessibilityRole="header" style={estilos.subtitulo}>Dale seguimiento</Texto>
      <View style={local.rapidos}>{([ ["combustible", "Cargar combustible"], ["odometro", "Anotar km"], ["mantenimiento", "Servicio"] ] as const).filter(([tipo]) => tipo !== "combustible" || carro.combustible !== "electrico").map(([tipo, titulo]) => <Pressable key={tipo} accessibilityRole="button" accessibilityLabel={titulo}
        onPress={() => registrar(tipo)} style={local.rapido}>
        {{ combustible: <Fuel color={tonos.combustible} size={22} strokeWidth={1.8} />, odometro: <Gauge color={tonos.odometro} size={22} strokeWidth={1.8} />, mantenimiento: <Wrench color={tonos.mantenimiento} size={22} strokeWidth={1.8} /> }[tipo]}<Texto style={local.rotulo}>{titulo}</Texto>
      </Pressable>)}</View>
      <Texto accessibilityRole="header" style={estilos.subtitulo}>Línea de tiempo</Texto>
      {!datos.eventos.length && <Texto style={estilos.bajada}>Aquí verás lo que le haces a {carro.apodo}. Empieza con una carga, un servicio o los km de hoy.</Texto>}
      {datos.eventos.map((evento, i, lista) => {
        const grupo = grupoFecha(evento.fecha);
        return <View key={evento.id} style={{ gap: 8 }}>
          {(i === 0 || grupo !== grupoFecha(lista[i - 1].fecha)) && <Texto accessibilityRole="header" style={local.fecha}>{grupo}</Texto>}
          <EventoFila evento={evento} />
        </View>;
      })}
    </>}
    <Boton titulo={extras ? "Ocultar opciones de la línea de tiempo" : "Anotar falla o nota"} secundario alPulsar={() => mostrarExtras(!extras)} />
    {extras && <View style={local.gestion}><Boton titulo="Anotar falla" secundario alPulsar={() => registrar("falla")} /><Boton titulo="Agregar nota" secundario alPulsar={() => registrar("nota")} /></View>}
  </>;
}

// Cifra grande con la unidad chica al lado, como la Ficha.
function Dato({ titulo, valor, unidad, detalle, icono, abrir }: { titulo: string; valor: string; unidad?: string; detalle: string; icono: ReactNode; abrir: () => void; universo: NombreUniverso }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${titulo}: ${valor}${unidad ? ` ${unidad}` : ""}. ${detalle}`} onPress={abrir} style={local.dato}>
    <View style={local.fila}>{icono}<ChevronRight color={tonos.secundario} size={17} /></View>
    <Texto style={estilos.nota}>{titulo}</Texto><View style={local.cifra}><Texto style={local.valor}>{valor}</Texto>{!!unidad && <Texto style={local.unidad}>{unidad}</Texto>}</View><Texto style={estilos.nota}>{detalle}</Texto>
  </Pressable>;
}

const local = crearEstilos(() => ({
  protagonista: { backgroundColor: tonos.fondo },
  identidad: { paddingTop: 8, gap: 3 },
  gestion: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  rotulo: { fontWeight: "500", fontSize: 14, flexShrink: 1, textAlign: "center" },
  vacio: { alignItems: "center", paddingVertical: 12 },
  control: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  bento: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  dato: { flexGrow: 1, flexBasis: "46%", minWidth: 120, padding: 14, gap: 6, borderRadius: 12, borderWidth: 1, borderColor: tonos.linea },
  cifra: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 4 },
  valor: { fontSize: 24, lineHeight: 29, fontWeight: "600", fontVariant: ["tabular-nums"] },
  unidad: { fontSize: 13, color: tonos.secundario },
  // «Te toca»: una barra fina en el color de Recordatorios marca la siguiente acción.
  siguiente: { padding: 16, paddingLeft: 18, gap: 10, borderRadius: 12, borderWidth: 1, borderColor: tonos.linea,
    borderLeftWidth: 3, borderLeftColor: tonos.universos.recordatorios.color },
  fila: { flexDirection: "row", alignItems: "center", gap: 10 },
  rapidos: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  rapido: { flex: 1, minWidth: 76, minHeight: 76, alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 6, borderWidth: 1, borderColor: tonos.linea, borderRadius: 12 },
  fecha: { color: tonos.secundario, fontSize: 13, fontWeight: "500", marginTop: 8, textTransform: "uppercase", letterSpacing: 0.6 },
}));
