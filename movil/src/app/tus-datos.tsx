import { Stack, useRouter } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { compartirCopia, elegirCopia, limpiarCopiaCompartida, recursosCopia } from "../copias-archivos";
import { conteosActuales, guardarAjuste, guardarCopia, leerAjuste, prepararCopia, restaurarCopia, resumenCopia, type Preparada } from "../datos/copia";
import { ErrorCopia } from "../datos/copia-zip";
import { fechaLegible, hoyLocal } from "../datos/bitacora";
import { useGaraje } from "../garaje-contexto";
import { EstadoLectura, useLectura } from "../garaje-ui";
import { Boton, Pantalla, Texto, Universo, estilos, tonos } from "../visual";

const fechaCopia = (iso: string) => fechaLegible(hoyLocal(new Date(iso)));

export default function TusDatos() {
  const db = useSQLiteContext(), router = useRouter();
  const { recargar } = useGaraje();
  const leer = useCallback(async () => ({ conteos: await conteosActuales(db), ultima: await leerAjuste(db, "ultima_copia"), previa: await leerAjuste(db, "copia_previa") }), [db]);
  const { datos, fallo, reintentar } = useLectura(leer);
  const [ocupado, ocupar] = useState("");
  const [mensaje, ponerMensaje] = useState("");
  const [error, ponerError] = useState("");
  const [rutaPreparada, guardarRuta] = useState<string>();
  const [vista, mostrarVista] = useState<{ copia: Preparada; deshacer: boolean }>();
  const pendiente = useRef<Preparada | undefined>(undefined);
  const bloqueo = useRef(false);
  usePreventRemove(!!ocupado, () => {});
  useEffect(() => () => { if (pendiente.current) void recursosCopia.almacen.borrar(pendiente.current.carpeta).catch(() => {}); }, []);
  useEffect(() => {
    if (Platform.OS !== "web" || !ocupado) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [ocupado]);
  const empezar = (texto: string) => {
    if (bloqueo.current) return false;
    bloqueo.current = true; ocupar(texto); ponerError(""); ponerMensaje(""); return true;
  };
  const terminar = () => { bloqueo.current = false; ocupar(""); };
  async function cancelar() {
    if (pendiente.current) await recursosCopia.almacen.borrar(pendiente.current.carpeta).catch(() => {});
    pendiente.current = undefined; mostrarVista(undefined);
  }
  async function guardar(reintento?: string) {
    const abrir = Platform.OS === "web" ? "Solicitando la descarga…" : "Abriendo Compartir…";
    if (!empezar(reintento ? abrir : "Preparando tu copia…")) return;
    let ruta = reintento;
    let fechaPendiente = false;
    try {
      if (!ruta) {
        await limpiarCopiaCompartida(rutaPreparada).catch(() => {});
        const copia = await guardarCopia(db, recursosCopia);
        ruta = copia.ruta;
        guardarRuta(ruta);
        await guardarAjuste(db, "ultima_copia", copia.datos.creada).catch(() => { fechaPendiente = true; });
        reintentar();
        ocupar(abrir);
      }
      await compartirCopia(ruta);
      const estado = Platform.OS === "web"
        ? "Descarga solicitada. Revisa Descargas para confirmar que tienes el archivo de la copia."
        : "Copia preparada. Confirma que el archivo llegó al destino que elegiste o vuelve a compartirlo.";
      ponerMensaje(estado);
      if (fechaPendiente) ponerError("No pudimos anotar la fecha de preparación.");
    } catch {
      ponerError(ruta ? "No pudimos abrir la copia para entregarla. Puedes reintentar o preparar una nueva."
        : "No pudimos preparar la copia. Tus datos siguen aquí. Vuelve a intentar.");
    } finally {
      terminar();
    }
  }
  async function elegir(deshacer = false) {
    if (!empezar(deshacer ? "Preparando el garaje anterior…" : "Leyendo la copia…")) return;
    try {
      const origen = deshacer && datos?.previa ? await recursosCopia.almacen.abrir(datos.previa) : await elegirCopia();
      if (!origen) return;
      const copia = await prepararCopia(origen, recursosCopia);
      pendiente.current = copia; mostrarVista({ copia, deshacer }); reintentar();
    } catch (e) { ponerError(e instanceof ErrorCopia ? e.message : "No pudimos abrir ese archivo de copia. Guárdalo en Descargas y vuelve a elegirlo. Tus datos siguen igual."); }
    finally { terminar(); }
  }
  async function restaurar() {
    if (!vista || !empezar("Restaurando tu garaje…")) return;
    try {
      await restaurarCopia(db, vista.copia, recursosCopia, vista.deshacer);
      guardarRuta(undefined);
      ponerMensaje(vista.deshacer ? "Listo. Recuperaste el garaje anterior." : `Listo. Volviste a la copia del ${fechaCopia(vista.copia.datos.creada)}.`);
      await cancelar(); await recargar(); reintentar();
    } catch { ponerError("No pudimos restaurar esta copia. Tus datos siguen igual. Puedes volver a intentar."); }
    finally { terminar(); }
  }
  return <Pantalla completa pie={<Boton titulo="Volver al garaje" secundario bloqueado={!!ocupado} alPulsar={() => router.dismissTo("/")} />}>
    <Stack.Screen options={{ gestureEnabled: !ocupado }} />
    <Universo nombre="garaje" titulo="Tus datos" bajada="Tu historial vive en este teléfono. Una copia te permite llevarlo a otro o recuperarlo." />
    {!datos ? <EstadoLectura fallo={fallo} reintentar={reintentar} /> : vista ? <View style={{ gap: 16 }}>
      <Texto accessibilityRole="header" style={estilos.subtitulo}>{vista.deshacer ? "Volver al garaje anterior" : "Antes de reemplazar"}</Texto>
      <Texto>Esta copia es del {fechaCopia(vista.copia.datos.creada)}: {resumenCopia(vista.copia.datos.conteos)}.</Texto>
      <Texto>Reemplaza lo que tienes ahora en este teléfono: {resumenCopia({ carros: datos.conteos.carros, registros: datos.conteos.registros })}.</Texto>
      {!vista.deshacer && <Texto style={estilos.nota}>Guardaremos una copia del garaje actual en este teléfono para que puedas deshacer.</Texto>}
      {vista.deshacer && <Texto style={estilos.nota}>También reemplaza lo que hayas registrado después de restaurar.</Texto>}
      <Boton titulo={vista.deshacer ? "Deshacer" : "Reemplazar"} bloqueado={!!ocupado} alPulsar={() => void restaurar()} />
      <Boton titulo="Cancelar" secundario bloqueado={!!ocupado} alPulsar={() => void cancelar()} />
    </View> : <>
      <Boton titulo="Guardar una copia" bloqueado={!!ocupado || !datos.conteos.carros} alPulsar={() => void guardar()} />
      {!!rutaPreparada && <Boton titulo={Platform.OS === "web" ? "Reintentar descarga" : "Volver a compartir"} secundario bloqueado={!!ocupado} alPulsar={() => void guardar(rutaPreparada)} />}
      <Texto style={estilos.nota}>{datos.ultima ? `Última preparación: ${fechaCopia(datos.ultima)}` : "Aún no has preparado una copia"}</Texto>
      {!datos.conteos.carros && <Texto style={estilos.nota}>Agrega un carro y tendrás algo que guardar</Texto>}
      <Texto style={estilos.bajada}>Guárdala fuera del teléfono: en Archivos, iCloud Drive o tu correo.</Texto>
      {Platform.OS === "web" && <Texto style={estilos.nota}>En este navegador la copia se descarga como un archivo. Revisa Descargas y guárdala fuera de este equipo.</Texto>}
      <Boton titulo="Restaurar una copia" secundario bloqueado={!!ocupado} alPulsar={() => void elegir()} />
      {!!datos.previa && <>
        <Texto style={estilos.nota}>Conservamos el garaje anterior en este teléfono hasta la próxima restauración.</Texto>
        <Boton titulo="Deshacer" secundario bloqueado={!!ocupado} alPulsar={() => void elegir(true)} />
      </>}
    </>}
    {!!ocupado && <Texto accessibilityLiveRegion="polite">{ocupado} Mantén esta pantalla abierta.</Texto>}
    {!!mensaje && <Texto accessibilityLiveRegion="polite" style={{ color: tonos.verde }}>{mensaje}</Texto>}
    {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
  </Pantalla>;
}
