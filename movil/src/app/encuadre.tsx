import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSharedValue } from "react-native-reanimated";
import { alturaBanner, BannerCarro, estilosFicha } from "../banner-carro";
import { guardarFotoCarro, leerCarro, type Carro } from "../datos/bitacora";
import { encuadreInicial, leerEncuadre, limitarEncuadre, type Encuadre } from "../datos/encuadre";
import { borrarFoto, guardarFoto, liberarFoto } from "../fotos";
import { useGaraje } from "../garaje-contexto";
import { EstadoLectura, useLectura } from "../garaje-ui";
import { Boton, Pantalla, Texto, crearEstilos, estilos, tonos } from "../visual";

export default function EncuadreCarro() {
  const { carroId, origen, extension } = useLocalSearchParams<{ carroId: string; origen?: string; extension?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const leer = useCallback(() => leerCarro(db, carroId), [db, carroId]);
  const { datos, fallo, reintentar } = useLectura(leer);
  if (!datos || (!origen && !datos.foto)) return <Pantalla completa>
    {datos === undefined ? <EstadoLectura fallo={fallo} reintentar={reintentar} /> : <Texto style={estilos.bajada}>{datos ? "Elige primero tu foto desde la ficha del carro." : "Este carro ya no está en tu garaje."}</Texto>}
    <Boton titulo="Volver a la ficha" secundario alPulsar={() => router.dismissTo({ pathname: "/ficha", params: { carroId } })} />
  </Pantalla>;
  return <EditorEncuadre key={`${datos.id}-${datos.foto}`} carro={datos} origen={origen} extension={extension} />;
}

function EditorEncuadre({ carro, origen, extension }: { carro: Carro; origen?: string; extension?: string }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const { recargar } = useGaraje();
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const [enBanner, verBanner] = useState(true);
  const encuadre = useSharedValue<Encuadre>(origen ? encuadreInicial : leerEncuadre(carro.fotoEncuadre));
  const [lista, cargar] = useState(false);
  const [ocupado, ocupar] = useState(false);
  const [error, ponerError] = useState("");
  const [guardado, confirmar] = useState(false);
  const [limpieza, pedirLimpieza] = useState(false);
  const bloqueo = useRef(false);
  const [archivo] = useState(() => origen ? `${randomUUID()}.${extension}` : carro.foto!);
  usePreventRemove(ocupado, () => {});
  useEffect(() => () => { if (origen) liberarFoto(origen); }, [origen]);
  const volver = () => router.dismissTo({ pathname: "/ficha", params: { carroId: carro.id } });
  const cambiar = (cambio: Partial<Encuadre>) => { encuadre.value = limitarEncuadre({ ...encuadre.value, ...cambio }); };

  async function guardar() {
    if (bloqueo.current || !lista) return;
    bloqueo.current = true; ocupar(true); ponerError("");
    let persistido = false;
    try {
      if (origen) {
        if (!/^(jpg|png|webp|heic|gif|avif)$/.test(extension ?? "")) throw new Error("Elige una foto compatible desde la ficha.");
        await guardarFoto(archivo, origen);
      }
      await guardarFotoCarro(db, carro.id, carro.foto, archivo, encuadre.value);
      persistido = true; confirmar(true);
      await recargar();
      if (origen && carro.foto) {
        pedirLimpieza(true);
        await borrarFoto(carro.foto);
        pedirLimpieza(false);
      }
    } catch (err) {
      if (origen && !persistido) {
        try { await borrarFoto(archivo); }
        catch { ponerError("No se guardó el cambio. Quedó una copia sin usar en el teléfono. Puedes volver a intentar."); return; }
      }
      ponerError(persistido ? "El encuadre se guardó. Falta eliminar la foto anterior del teléfono." : err instanceof Error ? err.message : "No pudimos guardar. Tu foto anterior sigue igual; vuelve a intentar.");
    } finally { bloqueo.current = false; ocupar(false); }
  }

  async function limpiar() {
    if (!carro.foto || bloqueo.current) return;
    bloqueo.current = true; ocupar(true);
    try { await borrarFoto(carro.foto); pedirLimpieza(false); ponerError(""); }
    catch { ponerError("El encuadre está guardado. No pudimos eliminar la foto anterior; vuelve a intentar."); }
    finally { bloqueo.current = false; ocupar(false); }
  }

  return <View style={estilos.fondo}>
    <StatusBar style={enBanner ? "light" : "auto"} />
    <ScrollView contentContainerStyle={{ paddingBottom: 20 }} scrollEventThrottle={32}
      onScroll={(e) => verBanner(e.nativeEvent.contentOffset.y < alturaBanner(height, fontScale) - insets.top)}>
      <BannerCarro carro={carro} origen={origen} encuadre={encuadre} editable={!ocupado && !guardado} alCargar={cargar} />
      <View style={local.controles}>
        <Texto accessibilityRole="header" style={estilos.subtitulo}>{guardado ? "Encuadre guardado" : "Ajusta tu foto"}</Texto>
        <Texto style={estilos.bajada}>{guardado ? "Así se verá en la ficha de tu carro." : "Arrastra para mover y pellizca para acercar. También puedes usar los botones. Guardar cambia solo el encuadre: tu foto queda completa."}</Texto>
        {!guardado && <>
          <View style={local.fila}><View style={{ flex: 1 }}><Boton titulo="Alejar" secundario bloqueado={!lista || ocupado} alPulsar={() => cambiar({ escala: encuadre.value.escala - 0.25 })} /></View>
            <View style={{ flex: 1 }}><Boton titulo="Acercar" secundario bloqueado={!lista || ocupado} alPulsar={() => cambiar({ escala: encuadre.value.escala + 0.25 })} /></View></View>
          <Texto style={estilos.nota}>Al acercar puedes mover la foto sin dejar bordes vacíos.</Texto>
          <View style={local.flechas}>{([
            ["Mover foto a la izquierda", ArrowLeft, -0.15, 0], ["Mover foto hacia arriba", ArrowUp, 0, -0.15],
            ["Mover foto hacia abajo", ArrowDown, 0, 0.15], ["Mover foto a la derecha", ArrowRight, 0.15, 0],
          ] as const).map(([etiqueta, Icono, x, y]) => <Pressable key={etiqueta} accessibilityRole="button" accessibilityLabel={etiqueta}
            disabled={!lista || ocupado} accessibilityState={{ disabled: !lista || ocupado }} style={estilosFicha.redondo}
            onPress={() => cambiar({ x: encuadre.value.x + x, y: encuadre.value.y + y })}><Icono color={tonos.texto} size={22} /></Pressable>)}</View>
          <Boton titulo="Restablecer" secundario bloqueado={!lista || ocupado} alPulsar={() => { encuadre.value = encuadreInicial; }} />
        </>}
      </View>
    </ScrollView>
    <View style={[estilosFicha.pie, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
      {guardado ? <>
        {limpieza && <Boton titulo="Volver a intentar la limpieza" secundario bloqueado={ocupado} alPulsar={() => void limpiar()} />}
        <Boton titulo="Volver a la ficha" bloqueado={ocupado || limpieza} alPulsar={volver} />
      </> : <>
        <Boton titulo={ocupado ? "Guardando…" : "Guardar encuadre"} bloqueado={!lista || ocupado} alPulsar={() => void guardar()} />
        <Boton titulo="Cancelar" secundario bloqueado={ocupado} alPulsar={volver} />
      </>}
    </View>
  </View>;
}
const local = crearEstilos(() => ({
  controles: { padding: 20, gap: 14, backgroundColor: tonos.fondo },
  fila: { flexDirection: "row", gap: 12 },
  flechas: { flexDirection: "row", justifyContent: "center", gap: 16 },
}));
