import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { ArrowLeft, Bell, CircleDollarSign, Gauge, Image as IconoImagen, Pencil } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alturaBanner, BannerCarro, estilosFicha } from "../banner-carro";
import { carrocerias, coloresCarro } from "../datos/apariencia";
import { combustibles, dinero, guardarFotoCarro, leerAvisos, leerCarro, leerEventos } from "../datos/bitacora";
import { encuadreInicial } from "../datos/encuadre";
import { fotoModelo } from "../datos/foto-modelo";
import { gastoDelMes, kmActual, proximoVencimiento } from "../datos/panel";
import { EventoFila } from "../evento-fila";
import { borrarFoto, elegirFoto } from "../fotos";
import { useGaraje } from "../garaje-contexto";
import { EstadoLectura, Fila, useLectura } from "../garaje-ui";
import { Registrar } from "../registrar";
import { Boton, Pantalla, Texto, crearEstilos, estilos, tonos } from "../visual";

const numero = new Intl.NumberFormat("es-PA", { maximumFractionDigits: 1 });

export default function Ficha() {
  const { carroId } = useLocalSearchParams<{ carroId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const [enBanner, verBanner] = useState(true);
  const { recargar } = useGaraje();
  const leer = useCallback(async () => {
    const [carro, eventos, avisos] = await Promise.all([leerCarro(db, carroId), leerEventos(db, carroId), leerAvisos(db, carroId)]);
    return { carro, eventos, avisos };
  }, [db, carroId]);
  const { datos, fallo, reintentar } = useLectura(leer);
  useEffect(() => { verBanner(true); }, [datos]);
  const [error, ponerError] = useState("");
  const [permiso, pedirPermiso] = useState(false);
  const [ocupado, ocupar] = useState(false);
  const bloqueo = useRef(false);
  const [quitar, confirmarQuitar] = useState(false);
  const [pendiente, limpiarPendiente] = useState<string>();
  const volver = () => router.canGoBack() ? router.back() : router.replace("/");
  const editar = () => router.push({ pathname: "/carro", params: { id: carroId } });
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

  if (!datos?.carro) return <Pantalla completa>
    {datos ? <Texto style={estilos.aviso}>Este carro ya no está en tu garaje.</Texto> : <EstadoLectura fallo={fallo} reintentar={reintentar} />}
    <Boton titulo="Volver al garaje" secundario alPulsar={() => router.dismissTo("/")} />
  </Pantalla>;
  const { carro, eventos, avisos } = datos;
  const km = kmActual(eventos), gasto = gastoDelMes(eventos), proximo = proximoVencimiento(avisos, eventos);
  const plazo = proximo ? [proximo.faltanKm === null ? null : `${numero.format(Math.max(0, proximo.faltanKm))} km`,
    proximo.faltanDias === null ? null : `${Math.max(0, proximo.faltanDias)} días`].filter(Boolean).join(" o ") : "";
  const referencia = fotoModelo(carro.marca, carro.modelo);
  const caracteristicas = [
    ["Marca", carro.marca], ["Modelo", carro.modelo], ["Año", carro.anio?.toString()], ["Motor", carro.motor],
    ["Combustible", combustibles[carro.combustible]], ["Color", coloresCarro[carro.color]], ["Forma", carro.carroceria ? carrocerias[carro.carroceria] : null],
    ...(carro.kmLitroEstimado ? [["Consumo estimado", `${numero.format(carro.kmLitroEstimado)} km/L`]] : []),
  ];
  const tarjetas = [
    { dato: "km", titulo: "Kilometraje actual", valor: km === null ? "Anota los km" : numero.format(km).replaceAll(",", ",\u200B"), detalle: km === null ? "Lectura del tablero" : "km en el tablero", universo: "rutas", Icono: Gauge },
    { dato: "servicio", titulo: "Próximo servicio", valor: proximo ? proximo.vencido ? "Ya toca" : plazo || "Anota los km" : "Sin aviso", detalle: proximo?.aviso.titulo ?? "Crea un recordatorio", universo: "recordatorios", Icono: Bell },
    { dato: "gasto", titulo: "Gastado este mes", valor: gasto.centavos === null ? "Anota un gasto" : dinero(gasto.centavos), detalle: gasto.parcial ? "Parcial · faltan montos" : "Cargas y trabajos", universo: "garaje", Icono: CircleDollarSign },
  ] as const;
  return <View style={estilos.fondo}>
    <StatusBar style={enBanner ? "light" : "auto"} />
    <ScrollView testID="scroll-ficha" contentContainerStyle={{ paddingBottom: 24 }} scrollEventThrottle={32}
      onScroll={(e) => verBanner(e.nativeEvent.contentOffset.y < alturaBanner(height, fontScale) - 28 - insets.top)}>
      <BannerCarro carro={carro} controles={<>
        <Pressable accessibilityRole="button" accessibilityLabel="Volver" style={estilosFicha.redondo} onPress={volver}><ArrowLeft color={tonos.texto} size={22} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Editar carro" style={estilosFicha.redondo} onPress={editar}><Pencil color={tonos.texto} size={21} /></Pressable>
      </>} />
      <View testID="hoja-ficha" style={[local.hoja, { paddingLeft: Math.max(20, insets.left), paddingRight: Math.max(20, insets.right) }]}>
        <View testID="datos-ficha" style={[local.tarjetas, fontScale > 1.3 && { flexDirection: "column" }]}>{tarjetas.map(({ dato, titulo, valor, detalle, universo, Icono }) => {
          const u = tonos.universos[universo];
          return <Pressable key={dato} accessibilityRole="button" accessibilityLabel={`${titulo}: ${valor.replaceAll("\u200B", "")}. ${detalle}`} style={[local.tarjeta, { backgroundColor: u.suave, paddingHorizontal: width < 360 ? 8 : 10 }]}
            onPress={() => router.push({ pathname: "/panel", params: { carroId, dato } })}>
            <Icono color={u.tinta} size={23} /><Texto style={[local.valor, { color: u.tinta, fontSize: width < 360 ? 18 : 22 }, (dato === "km" && km === null || dato === "servicio" || dato === "gasto" && gasto.centavos === null) && { fontSize: 17 }]}>{valor}</Texto>
            <Texto style={[local.rotulo, width < 360 && { fontSize: 12 }]}>{titulo}</Texto><Texto style={local.detalle}>{detalle}</Texto>
          </Pressable>;
        })}</View>
        <Texto style={estilos.bajada}>Su historia se construye con lo que anotas. Aquí puedes revisar los datos del carro y sus últimos registros.</Texto>
        <Texto accessibilityRole="header" style={estilos.subtitulo}>Características</Texto>
        <View>{caracteristicas.map(([rotulo, valor]) => valor ? <View key={rotulo} style={local.caracteristica}>
          <Texto style={estilos.nota}>{rotulo}</Texto><Texto style={local.caracteristicaValor}>{valor}</Texto>
        </View> : <Fila key={rotulo} titulo={rotulo!} detalle="Agregar" abrir={editar} />)}</View>
        <Texto accessibilityRole="header" style={estilos.subtitulo}>Últimos registros</Texto>
        {eventos.length ? eventos.slice(0, 3).map((evento) => <EventoFila key={evento.id} evento={evento} />)
          : <Texto style={estilos.bajada}>Todavía no hay registros. Empieza con el kilometraje.</Texto>}
        <Texto accessibilityRole="header" style={estilos.subtitulo}>Foto</Texto>
        <Fila titulo={carro.foto ? "Cambiar foto" : "Usar mi propia foto"} abrir={() => { if (!ocupado) void seleccionar(); }} />
        {Platform.OS !== "web" && <Fila titulo="Tomar foto con la cámara" abrir={() => { if (!ocupado) void seleccionar(true); }} />}
        {!!carro.foto && <><Fila titulo="Ajustar encuadre" abrir={ajustar} />
          <Fila titulo="Volver a la foto del modelo" abrir={() => confirmarQuitar(true)} /></>}
        {!carro.foto && referencia && <Texto style={estilos.nota}>Foto de referencia del modelo. Puede ser de otro año, versión o color.{"\n"}Foto: {referencia.autor} · {referencia.licencia}</Texto>}
      </View>
    </ScrollView>
    <View style={[estilosFicha.pie, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
      {permiso && <Boton titulo="Abrir Ajustes" secundario alPulsar={() => { void Linking.openSettings().catch(() => ponerError("Abre Ajustes del teléfono y busca Garage Spaceboard para dar acceso.")); }} />}
      {!!pendiente && <><Texto style={estilos.nota}>La foto se quitó de la ficha. Falta eliminar el archivo del teléfono.</Texto>
        <Boton titulo="Volver a intentar la limpieza" bloqueado={ocupado} secundario alPulsar={() => { void borrarFoto(pendiente).then(() => { limpiarPendiente(undefined); ponerError(""); }, () => ponerError("No pudimos eliminar el archivo. Vuelve a intentar.")); }} /></>}
      <View style={local.pieFila}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ajustar foto" accessibilityState={{ disabled: ocupado }} disabled={ocupado} style={estilosFicha.redondo}
          onPress={() => carro.foto ? ajustar() : void seleccionar()}><IconoImagen color={tonos.texto} size={22} /></Pressable>
        <Registrar carro={carro} ancho />
      </View>
    </View>
    <Modal visible={quitar} transparent animationType="none" onRequestClose={() => { if (!ocupado) confirmarQuitar(false); }}>
      <View style={local.velo}><View accessibilityViewIsModal style={local.confirmacion}>
        <Texto accessibilityRole="header" style={estilos.subtitulo}>¿Quitar tu foto?</Texto>
        <Texto>La foto del modelo vuelve a aparecer.</Texto>
        {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
        <Boton titulo="Quitar mi foto" bloqueado={ocupado} alPulsar={() => void quitarFoto()} />
        <Boton titulo="Cancelar" secundario bloqueado={ocupado} alPulsar={() => confirmarQuitar(false)} />
      </View></View>
    </Modal>
  </View>;
}

const local = crearEstilos(() => ({
  hoja: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 24, gap: 20, backgroundColor: tonos.fondo },
  tarjetas: { flexDirection: "row", gap: 8 },
  tarjeta: { flex: 1, minWidth: 0, borderRadius: 20, padding: 10, gap: 7 },
  valor: { fontSize: 22, fontWeight: "900", fontVariant: ["tabular-nums"] },
  rotulo: { fontWeight: "800", fontSize: 13 },
  detalle: { color: tonos.secundario, fontSize: 12 },
  caracteristica: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 20, minHeight: 52, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: tonos.linea },
  caracteristicaValor: { flexShrink: 1, textAlign: "right", fontWeight: "800" },
  pieFila: { flexDirection: "row", alignItems: "center", gap: 12 },
  velo: { flex: 1, backgroundColor: tonos.velo, alignItems: "center", justifyContent: "center", padding: 24 },
  confirmacion: { width: "100%", maxWidth: 460, padding: 24, borderRadius: 28, backgroundColor: tonos.fondo, gap: 16 },
}));
