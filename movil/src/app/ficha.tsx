import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { ArrowLeft, Bell, CircleDollarSign, Gauge, Info, Pencil } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { Linking, Modal, Platform, Pressable, ScrollView, Share, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BannerCarro } from "../banner-carro";
import { carrocerias, coloresCarro } from "../datos/apariencia";
import { combustibles, dinero, guardarFotoCarro, leerAvisos, leerCarro, leerEventos } from "../datos/bitacora";
import { litrosPorCien } from "../datos/consumo";
import { encuadreInicial } from "../datos/encuadre";
import { fotoModelo } from "../datos/foto-modelo";
import { hojaDeVida } from "../datos/hoja-de-vida";
import { consumoDelCarro, gastoDelMes, kmEstimado, proximoVencimiento, textoServicio } from "../datos/panel";
import { leerViajesDelCarro } from "../rutas/datos";
import { recorridosDe } from "../rutas/semanal";
import { generacionPara, transmisionTexto, tracciones } from "../datos/vehiculos";
import { especificacionesDe } from "../datos/especificaciones-carga";
import { EventoFila } from "../evento-fila";
import { borrarFoto, elegirFoto } from "../fotos";
import { useGaraje } from "../garaje-contexto";
import { useLectura } from "../garaje-ui";
import { BotonFicha as Boton, FilaFicha, IconoFicha, TextoFicha as Texto, ficha } from "../ficha-ui";
import { Registrar } from "../registrar";
import { crearEstilos, tonos } from "../visual";

const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });

export default function Ficha() {
  const { carroId } = useLocalSearchParams<{ carroId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const [anchoContenido, medirContenido] = useState(width - 40);
  const { recargar } = useGaraje();
  const leer = useCallback(async () => {
    const [carro, eventos, avisos, viajes] = await Promise.all([leerCarro(db, carroId), leerEventos(db, carroId), leerAvisos(db, carroId), leerViajesDelCarro(db, carroId)]);
    return { carro, eventos, avisos, viajes };
  }, [db, carroId]);
  const { datos, fallo, reintentar } = useLectura(leer);
  const [error, ponerError] = useState("");
  const [permiso, pedirPermiso] = useState(false);
  const [ocupado, ocupar] = useState(false);
  const bloqueo = useRef(false);
  const [quitar, confirmarQuitar] = useState(false);
  const [pendiente, limpiarPendiente] = useState<string>();
  const volver = () => router.canGoBack() ? router.back() : router.replace("/");
  const editar = () => router.push({ pathname: "/carro", params: { id: carroId, origen: "ficha" } });
  const ajustar = () => router.push({ pathname: "/encuadre", params: { carroId } });

  async function seleccionar(camara = false) {
    if (bloqueo.current) return;
    bloqueo.current = true; ocupar(true); ponerError(""); pedirPermiso(false);
    try {
      const foto = await elegirFoto(camara);
      if (foto) router.push({ pathname: "/encuadre", params: { carroId, origen: foto.uri, extension: foto.extension } });
    } catch (err) {
      ponerError(err instanceof Error ? err.message : "No pudimos abrir las fotos. Vuelve a intentar.");
      pedirPermiso(err instanceof Error && err.name === "PermisoFoto");
    } finally { bloqueo.current = false; ocupar(false); }
  }

  async function quitarFoto() {
    const carro = datos?.carro;
    if (!carro?.foto || bloqueo.current) return;
    bloqueo.current = true; ocupar(true); ponerError("");
    try {
      await guardarFotoCarro(db, carroId, carro.foto, null, encuadreInicial);
      limpiarPendiente(carro.foto);
      confirmarQuitar(false);
      await recargar(); reintentar();
      await borrarFoto(carro.foto);
      limpiarPendiente(undefined);
    } catch (err) {
      ponerError(err instanceof Error ? err.message : "No pudimos quitar tu foto. Puedes volver a intentar.");
    } finally { bloqueo.current = false; ocupar(false); }
  }

  if (!datos?.carro) return <View style={[ficha.fondo, { padding: 20, paddingTop: insets.top + 20, gap: 16 }]}>
    <Texto accessibilityRole={fallo ? "alert" : undefined}>{datos ? "Este carro ya no está en tu garaje." : fallo ? "No pudimos abrir estos datos." : "Cargando…"}</Texto>
    {fallo && <Boton titulo="Volver a intentar" secundario alPulsar={reintentar} />}
    <Boton titulo="Volver al garaje" secundario alPulsar={() => router.dismissTo("/")} />
  </View>;
  const { carro, eventos, avisos, viajes } = datos;
  const odometro = kmEstimado(eventos, recorridosDe(viajes)), km = odometro.km;
  const gasto = gastoDelMes(eventos), proximo = proximoVencimiento(avisos, eventos, undefined, km);
  const consumo = consumoDelCarro(eventos, carro);
  const faltaServicio = proximo?.faltanKm ?? proximo?.faltanDias ?? null;
  const unidadServicio = proximo?.faltanKm !== null ? "km" : "días";
  const servicio =proximo ? textoServicio(proximo, odometro.estimado) : null;
  const estadoAviso = servicio ? servicio.estado ?? (servicio.plazo ? `faltan ${servicio.plazo}` : "Anota km para ver cuánto falta") : "Crear uno";
  const referencia = fotoModelo(carro.marca, carro.modelo);
  const especificacion = generacionPara(especificacionesDe(carro.marca), carro.marca, carro.modelo, carro.anio);
  const caracteristicas = [
    ["Marca", carro.marca], ["Modelo", carro.modelo], ["Año", carro.anio?.toString()], ["Motor", carro.motor ?? (carro.combustible === "electrico" ? "Eléctrico" : null)],
    ["Transmisión", carro.transmision ? transmisionTexto(carro.transmision) : null], ["Tracción", carro.traccion ? tracciones[carro.traccion] : null],
    ["Combustible", combustibles[carro.combustible]], ["Color", coloresCarro[carro.color]], ["Forma", carro.carroceria ? carrocerias[carro.carroceria] : null],
  ];
  const cifras = [
    { dato: "km", titulo: "Kilometraje", valor: km === null ? "—" : numero.format(km), prefijo: km !== null && odometro.estimado ? "≈" : "", unidad: km === null ? "" : "km", detalle: km === null ? "Anotar km" : odometro.estimado ? `Estimado con ${odometro.viajes} ${odometro.viajes === 1 ? "viaje" : "viajes"}` : "Del tablero", universo: "rutas", Icono: Gauge, simbolo: "gauge.with.dots.needle.50percent", accion: () => router.push({ pathname: "/evento", params: { carroId, tipo: "odometro" } }) },
    { dato: "servicio", titulo: "Servicio", valor: faltaServicio === null ? "—" : numero.format(Math.max(0, faltaServicio)), prefijo: faltaServicio !== null && unidadServicio === "km" && odometro.estimado ? "≈" : "", unidad: faltaServicio === null ? "" : unidadServicio, detalle: servicio ? servicio.estado ?? (unidadServicio === "km" ? "Por recorrer" : "Por vencer") : "Crear aviso", universo: "recordatorios", Icono: Bell, simbolo: "bell", accion: () => router.push({ pathname: "/aviso", params: { carroId } }) },
    { dato: "gasto", titulo: "Este mes", valor: gasto.centavos === null ? "—" : dinero(gasto.centavos).slice(1), prefijo: gasto.centavos === null ? "" : "$", unidad: "", detalle: gasto.centavos === null ? "Anotar gasto" : gasto.parcial ? "Parcial · faltan montos" : "Cargas y trabajos", universo: "garaje", Icono: CircleDollarSign, simbolo: "dollarsign.circle", accion: () => router.push({ pathname: "/evento", params: { carroId, tipo: "combustible" } }) },
  ] as const;
  const cifrasEnColumna = fontScale > 1.3 || anchoContenido < 240 || cifras.some((c) => (c.prefijo + c.valor).length > (width < 360 ? 7 : 9));
  return <View style={ficha.fondo}>
    <StatusBar style="auto" />
    <ScrollView testID="scroll-ficha" contentContainerStyle={{ paddingBottom: 24 }}>
      <BannerCarro carro={carro} controles={<>
        <Pressable accessibilityRole="button" accessibilityLabel="Volver" style={ficha.control} onPress={volver}><IconoFicha nombre="chevron.left" respaldo={ArrowLeft} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Editar carro" style={ficha.control} onPress={editar}><IconoFicha nombre="pencil" respaldo={Pencil} /></Pressable>
      </>} />
      <View testID="hoja-ficha" onLayout={(e) => medirContenido(e.nativeEvent.layout.width - 40)} style={[local.hoja, { paddingLeft: Math.max(20, insets.left), paddingRight: Math.max(20, insets.right) }]}>
        <View testID="datos-ficha" style={[local.cifras, width < 360 && { gap: 8 }, cifrasEnColumna && { flexDirection: "column" }]}>{cifras.map(({ dato, titulo, valor, prefijo, unidad, detalle, universo, Icono, simbolo, accion }) => {
          return <Pressable key={dato} accessibilityRole="button" accessibilityLabel={`${titulo}: ${prefijo === "≈" ? "unos " : prefijo}${valor}${unidad ? ` ${unidad}` : ""}. ${detalle}`}
            style={local.cifra} onPress={valor === "—" && (dato !== "servicio" || !proximo) ? accion : () => router.push({ pathname: "/panel", params: { carroId, dato } })}>
            <IconoFicha nombre={simbolo} respaldo={Icono} color={tonos.universos[universo].tinta} size={16} />
            <Texto style={local.rotulo}>{titulo}</Texto>
            <View style={local.numeroFila}>
              {!!prefijo && <Texto style={local.unidad}>{prefijo}</Texto>}
              <Texto style={[local.valor, { fontSize: cifrasEnColumna ? 26 : width < 360 ? (prefijo + valor).length > 6 ? 18 : 20 : (prefijo + valor).length > 6 ? 23 : 26 }]}>{valor}</Texto>
              {!!unidad && <Texto style={local.unidad}>{unidad}</Texto>}
            </View>
            <Texto style={[local.detalle, valor === "—" && { color: tonos.ficha.texto }]}>{detalle}</Texto>
          </Pressable>;
        })}</View>
        <View testID="te-toca-ficha"><Texto accessibilityRole="header" style={ficha.titulo}>Te toca</Texto>
          <FilaFicha titulo={proximo?.aviso.titulo ?? "Sin avisos"} detalle={estadoAviso}
            abrir={() => router.push({ pathname: proximo ? "/panel" : "/aviso", params: { carroId, ...(proximo ? { dato: "servicio" } : {}) } })} />
        </View>
        <Texto accessibilityRole="header" style={ficha.titulo}>Características</Texto>
        <View>{caracteristicas.map(([rotulo, valor], i) => <FilaFicha key={rotulo} testID={i === 0 ? "primera-fila-ficha" : undefined} titulo={rotulo!} valor={valor || "Agregar"} abrir={editar} />)}</View>
        <FilaFicha titulo={consumo ? consumo.etiqueta === "medido" ? "Consumo medido" : "Consumo estimado" : "Consumo"}
          valor={consumo ? litrosPorCien(consumo.valor) : carro.combustible === "electrico" ? "Carro eléctrico" : "Ver cómo medirlo"}
          abrir={() => router.push({ pathname: "/panel", params: { carroId, dato: "consumo" } })} />
        {!!especificacion && <FilaFicha titulo="Fuente de las especificaciones" valor="Wikipedia" enlace abrir={() => { void Linking.openURL(`${especificacion.url}?oldid=${especificacion.revid}`).catch(() => ponerError("No pudimos abrir la fuente. Vuelve a intentar cuando tengas conexión.")); }} />}
        <Texto accessibilityRole="header" style={ficha.titulo}>Últimos registros</Texto>
        {eventos.length ? eventos.slice(0, 3).map((evento) => <EventoFila key={evento.id} evento={evento} sobrio />)
          : <FilaFicha titulo="Sin registros" valor="Anotar km" abrir={() => router.push({ pathname: "/evento", params: { carroId, tipo: "odometro" } })} />}
        <FilaFicha testID="compartir-hoja" titulo="Compartir hoja de vida" detalle="Para tu mecánico o un comprador"
          abrir={() => { void Share.share({ message: hojaDeVida(carro, eventos, recorridosDe(viajes)) }).catch(() => ponerError("No pudimos abrir el menú de compartir. Vuelve a intentar.")); }} />
        <View style={local.fotosTitulo}><Texto accessibilityRole="header" style={ficha.titulo}>Fotos</Texto>
          {!carro.foto && referencia && <Pressable accessibilityRole="button" accessibilityLabel="Créditos de la foto" style={ficha.control}
            onPress={() => router.push({ pathname: "/acerca-datos", params: { foto: referencia.archivo } })}><IconoFicha nombre="info.circle" respaldo={Info} size={20} /></Pressable>}
        </View>
        <FilaFicha titulo={carro.foto ? "Cambiar foto" : "Usar mi propia foto"} abrir={() => { if (!ocupado) void seleccionar(); }} />
        {Platform.OS !== "web" && <FilaFicha titulo="Tomar foto con la cámara" abrir={() => { if (!ocupado) void seleccionar(true); }} />}
        {!!carro.foto && <><FilaFicha titulo="Ajustar encuadre" abrir={ajustar} />
          <FilaFicha titulo="Volver a la foto del modelo" abrir={() => confirmarQuitar(true)} /></>}
      </View>
    </ScrollView>
    <View testID="pie-ficha" style={[ficha.pie, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {!!error && <Texto accessibilityRole="alert" style={ficha.error}>{error}</Texto>}
      {permiso && <Boton titulo="Abrir Ajustes" secundario alPulsar={() => { void Linking.openSettings().catch(() => ponerError("Abre Ajustes del teléfono y busca Garage Spaceboard para dar acceso.")); }} />}
      {!!pendiente && <><Texto style={ficha.secundario}>La foto se quitó de la ficha. Falta eliminar el archivo del teléfono.</Texto>
        <Boton titulo="Volver a intentar la limpieza" bloqueado={ocupado} secundario alPulsar={() => { void borrarFoto(pendiente).then(() => { limpiarPendiente(undefined); ponerError(""); }, () => ponerError("No pudimos eliminar el archivo. Vuelve a intentar.")); }} /></>}
      <Registrar carro={carro} ancho sobrio />
    </View>
    <Modal visible={quitar} transparent animationType="none" onRequestClose={() => { if (!ocupado) confirmarQuitar(false); }}>
      <View style={local.velo}><View accessibilityViewIsModal style={local.confirmacion}>
        <Texto accessibilityRole="header" style={ficha.titulo}>¿Quitar tu foto?</Texto>
        <Texto>La foto del modelo vuelve a aparecer.</Texto>
        {!!error && <Texto accessibilityRole="alert" style={ficha.error}>{error}</Texto>}
        <Boton titulo="Quitar mi foto" bloqueado={ocupado} alPulsar={() => void quitarFoto()} />
        <Boton titulo="Cancelar" secundario bloqueado={ocupado} alPulsar={() => confirmarQuitar(false)} />
      </View></View>
    </Modal>
  </View>;
}

const local = crearEstilos(() => ({
  hoja: { backgroundColor: tonos.ficha.fondo },
  cifras: { flexDirection: "row", alignItems: "stretch", gap: 12, paddingBottom: 16, borderBottomWidth: 0.5, borderBottomColor: tonos.ficha.linea },
  cifra: { flex: 1, minWidth: 0, gap: 6 },
  numeroFila: { flexDirection: "row", alignItems: "baseline", gap: 3, minHeight: 32 },
  valor: { fontSize: 26, fontWeight: "600", fontVariant: ["tabular-nums"] },
  unidad: { fontSize: 12, fontWeight: "400", color: tonos.ficha.secundario },
  rotulo: { fontSize: 12, minHeight: 16, color: tonos.ficha.rotulo },
  detalle: { color: tonos.ficha.secundario, fontSize: 12 },
  fotosTitulo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  velo: { flex: 1, backgroundColor: tonos.velo, alignItems: "center", justifyContent: "center", padding: 24 },
  confirmacion: { width: "100%", maxWidth: 460, padding: 24, borderRadius: 12, backgroundColor: tonos.ficha.fondo, gap: 16 },
}));
