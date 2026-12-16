import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from "react";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Check, ChevronRight } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { crearEstilos, Boton, Pantalla, Texto, Universo, estilos, tonos, type NombreUniverso } from "./visual";
import { useGaraje } from "./garaje-contexto";
import { fechaDMA, fechaLegible, hoyLocal, leerFechaDMA, sumarDias } from "./datos/bitacora";

export function useLectura<T>(leer: () => Promise<T>) {
  const [datos, ponerDatos] = useState<T>();
  const [fallo, marcarFallo] = useState(false);
  const [turno, reintentar] = useState(0);
  useFocusEffect(useCallback(() => {
    let vigente = true;
    ponerDatos(undefined);
    marcarFallo(false);
    leer().then((resultado) => { if (vigente) ponerDatos(resultado); }, () => { if (vigente) marcarFallo(true); });
    return () => { vigente = false; };
  }, [leer, turno]));
  return { datos, fallo, reintentar: () => reintentar((n) => n + 1) };
}

export function EstadoLectura({ fallo, reintentar }: { fallo: boolean; reintentar: () => void }) {
  return fallo ? <>
    <Texto accessibilityRole="alert" style={estilos.aviso}>No pudimos abrir estos datos.</Texto>
    <Boton titulo="Volver a intentar" secundario alPulsar={reintentar} />
  </> : <Texto accessibilityLiveRegion="polite" style={estilos.nota}>Cargando…</Texto>;
}

export function SelectorCarro() {
  const { carros, activo, elegir } = useGaraje();
  if (!activo) return null;
  return (
    <View style={local.grupo}>
      <Texto style={estilos.nota}>Carro activo</Texto>
      <View style={local.opciones}>
        {carros.map((carro) => <Opcion key={carro.id} rotulo={carro.apodo} activa={carro.id === activo.id} cambiar={() => elegir(carro.id)} />)}
      </View>
    </View>
  );
}

const ContextoUniverso = createContext<NombreUniverso>("garaje");

export function Opcion({ rotulo, activa, cambiar, bloqueada, universo }: {
  rotulo: string; activa: boolean; cambiar: () => void; bloqueada?: boolean; universo?: NombreUniverso;
}) {
  const contexto = useContext(ContextoUniverso);
  const u = tonos.universos[universo ?? contexto];
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: activa, disabled: bloqueada }} disabled={bloqueada} onPress={cambiar}
      style={[local.opcion, activa && { borderColor: tonos.texto, backgroundColor: tonos.suave }]}>
      {/* Look adulto: la elegida se marca en grafito; el color del universo queda solo en la palomita. */}
      <Texto style={[local.rotuloOpcion, activa && { color: tonos.texto, fontWeight: "600" }]}>{activa && <Texto style={{ color: u.tinta, fontWeight: "600" }}>✓ </Texto>}{rotulo}</Texto>
    </Pressable>
  );
}

export function Fila({ titulo, detalle, abrir }: { titulo: string; detalle?: string; abrir: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={abrir} style={local.fila}>
      <View style={{ flex: 1, gap: 3 }}>
        <Texto style={local.rotulo}>{titulo}</Texto>
        {!!detalle && <Texto style={estilos.nota}>{detalle}</Texto>}
      </View>
      <ChevronRight size={21} color={tonos.enlace} />
    </Pressable>
  );
}

/**
 * Un campo responde una pregunta concreta. `ayuda` dice qué escribir o para qué sirve y queda visible
 * mientras se escribe; no se usa un placeholder como única explicación.
 */
export function Campo({ etiqueta, ayuda, valor, cambiar, maximo = 80, modo = "text", grande }: {
  etiqueta: string; ayuda?: string; valor: string; cambiar: (texto: string) => void; maximo?: number;
  modo?: "text" | "decimal" | "numeric"; grande?: boolean;
}) {
  return (
    <View style={local.grupo}>
      <Texto style={local.rotulo}>{etiqueta}</Texto>
      {!!ayuda && <Texto style={estilos.nota}>{ayuda}</Texto>}
      <TextInput accessibilityLabel={etiqueta} accessibilityHint={ayuda} value={valor} onChangeText={cambiar}
        maxLength={maximo} inputMode={modo} style={[estilos.texto, local.campo, grande && local.grande]} />
    </View>
  );
}

export function Opciones({ children }: PropsWithChildren) {
  return <View style={local.opciones}>{children}</View>;
}

/** «¿Cuándo?» con Hoy y Ayer a un toque; otra fecha se escribe como día/mes/año. */
export function Cuando({ etiqueta, ayuda, valor, cambiar, rapidas = true, universo }: {
  etiqueta: string; ayuda?: string; valor: string; cambiar: (fecha: string) => void; rapidas?: boolean; universo?: NombreUniverso;
}) {
  const hoy = hoyLocal();
  const ayer = sumarDias(hoy, -1);
  const [otra, abrirOtra] = useState(() => !rapidas || (valor !== hoy && valor !== ayer));
  const [texto, escribir] = useState(() => valor ? fechaDMA(valor) : "");
  return (
    <View style={local.grupo}>
      <Texto style={local.rotulo}>{etiqueta}</Texto>
      {!!ayuda && <Texto style={estilos.nota}>{ayuda}</Texto>}
      {rapidas && <Opciones>
        <Opcion universo={universo} rotulo="Hoy" activa={!otra && valor === hoy} cambiar={() => { abrirOtra(false); cambiar(hoy); }} />
        <Opcion universo={universo} rotulo="Ayer" activa={!otra && valor === ayer} cambiar={() => { abrirOtra(false); cambiar(ayer); }} />
        <Opcion universo={universo} rotulo="Otra fecha" activa={otra} cambiar={() => { abrirOtra(true); escribir(valor ? fechaDMA(valor) : ""); }} />
      </Opciones>}
      {otra && <>
        <TextInput accessibilityLabel={`${etiqueta} Día, mes y año`} accessibilityHint="Ejemplo: 12/11/2026" value={texto}
          inputMode="text" maxLength={10} style={[estilos.texto, local.campo]}
          onChangeText={(nuevo) => { escribir(nuevo); cambiar(leerFechaDMA(nuevo) ?? ""); }} />
        <Texto style={estilos.nota}>{texto && !leerFechaDMA(texto) ? "Escribe día/mes/año, por ejemplo 12/11/2026." : valor ? fechaLegible(valor) : "Día/mes/año, por ejemplo 12/11/2026."}</Texto>
      </>}
    </View>
  );
}

/** Sección plegable. `titulo` nombra lo que contiene: «Litros y tanque lleno», no «detalles opcionales». */
export function Opcionales({ titulo, children, abierto = false }: PropsWithChildren<{ titulo: string; abierto?: boolean }>) {
  const [visible, mostrar] = useState(abierto);
  return (
    <View style={local.grupo}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: visible }}
        onPress={() => mostrar(!visible)} style={local.opcion}>
        <Texto style={local.rotulo}>{visible ? `− ${titulo}` : `+ ${titulo}`}</Texto>
      </Pressable>
      {visible && children}
    </View>
  );
}

type Confirmacion = { titulo: string; detalle: string; limpiar?: () => Promise<void>; destino?: Href };

export function Editor({ titulo, subtitulo, universo, destino = "/", guardar, borrar, advertencia, children, sucio, atajo }: PropsWithChildren<{
  titulo: string; subtitulo?: string; destino?: Href; guardar: () => Promise<Confirmacion | null>;
  borrar?: () => Promise<Confirmacion>; advertencia?: string; sucio: boolean; universo?: NombreUniverso;
  atajo?: { detalle: ReactNode; titulo: string; guardar: () => Promise<Confirmacion | null> };
}>) {
  const router = useRouter();
  const [error, ponerError] = useState("");
  const [ocupado, ocupar] = useState(false);
  const [confirmacion, confirmar] = useState<Confirmacion>();
  const [pregunta, preguntar] = useState<"salir" | "borrar">();
  const [salir, autorizarSalida] = useState(false);
  const bloqueo = useRef(false);
  const limpieza = useRef<(() => Promise<void>) | undefined>(undefined);

  usePreventRemove(ocupado || (sucio && !salir && !confirmacion), () => {
    if (!ocupado) preguntar("salir");
  });
  useEffect(() => {
    if (salir) router.dismissTo(destino);
  }, [salir, router, destino]);

  async function ejecutar(accion: () => Promise<Confirmacion | null>) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    ocupar(true);
    ponerError("");
    try {
      const resultado = await accion();
      // null: no se guardó nada y la propia pantalla ya muestra qué confirmar (p. ej. una lectura de km por revisar).
      if (!resultado) return;
      confirmar(resultado);
      limpieza.current = resultado.limpiar;
      await limpieza.current?.();
      limpieza.current = undefined;
    } catch (err) {
      ponerError(limpieza.current
        ? "El cambio se guardó. Quedaron fotos por eliminar."
        : err instanceof Error ? err.message : "No pudimos guardar el cambio. Puedes volver a intentar.");
    } finally {
      ocupar(false);
      bloqueo.current = false;
    }
  }

  async function limpiar() {
    if (!confirmacion || !limpieza.current) return;
    await ejecutar(async () => ({ ...confirmacion, limpiar: limpieza.current }));
  }

  if (confirmacion) return (
    <Pantalla completa pie={<>
      {error ? <Boton titulo="Volver a intentar la limpieza" secundario bloqueado={ocupado} alPulsar={() => void limpiar()} /> : null}
      <Boton titulo="Listo" bloqueado={ocupado} alPulsar={() => router.dismissTo(confirmacion.destino ?? destino)} />
    </>}>
      <View style={local.exito}><Check size={30} color={tonos.verde} /></View>
      {universo ? <Universo nombre={universo} titulo={confirmacion.titulo} />
        : <Texto accessibilityRole="header" style={estilos.titulo}>{confirmacion.titulo}</Texto>}
      <Texto style={estilos.correcto}>{confirmacion.detalle}</Texto>
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
    </Pantalla>
  );

  return (
    <ContextoUniverso.Provider value={universo ?? "garaje"}>
    <KeyboardAvoidingView style={estilos.fondo} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pantalla completa>
        {universo ? <Universo nombre={universo} titulo={titulo} bajada={subtitulo} /> : <>
          <Texto accessibilityRole="header" style={estilos.titulo}>{titulo}</Texto>
          {!!subtitulo && <Texto style={estilos.bajada}>{subtitulo}</Texto>}
        </>}
        {!pregunta && atajo && <View style={estilos.tarjeta}>
          {atajo.detalle}
          <Boton titulo={ocupado ? "Guardando…" : atajo.titulo} bloqueado={ocupado} alPulsar={() => void ejecutar(atajo.guardar)} />
        </View>}
        {children}
        {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
        {pregunta ? <>
          <Texto accessibilityRole="alert" style={estilos.aviso}>
            {pregunta === "salir" ? "¿Salir sin guardar estos cambios?" : advertencia}
          </Texto>
          <Boton titulo="Seguir editando" secundario bloqueado={ocupado} alPulsar={() => preguntar(undefined)} />
          <Boton titulo={pregunta === "salir" ? "Salir sin guardar" : "Confirmar eliminación"} bloqueado={ocupado}
            alPulsar={() => { if (pregunta === "salir") autorizarSalida(true); else if (borrar) void ejecutar(borrar); }} />
        </> : <>
          {/* Con el atajo a la vista, su botón es la acción principal: Guardar pasa a secundario (una acción principal por paso). */}
          <Boton titulo={ocupado ? "Guardando…" : "Guardar"} secundario={Boolean(atajo)} bloqueado={ocupado} alPulsar={() => void ejecutar(guardar)} />
          <Boton titulo="Volver" secundario bloqueado={ocupado} alPulsar={() => router.dismissTo(destino)} />
          {borrar && <Boton titulo="Eliminar" peligro bloqueado={ocupado} alPulsar={() => preguntar("borrar")} />}
        </>}
      </Pantalla>
    </KeyboardAvoidingView>
    </ContextoUniverso.Provider>
  );
}

const local = crearEstilos(() => ({
  grupo: { gap: 8 },
  opciones: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  campo: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: tonos.borde, padding: 10 },
  grande: { fontSize: 28, fontWeight: "600", minHeight: 60, fontVariant: ["tabular-nums"] },
  rotulo: { fontWeight: "600" },
  rotuloOpcion: { fontWeight: "500" },
  opcion: { paddingVertical: 10, paddingHorizontal: 14, minHeight: 44, justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: tonos.linea },
  fila: { minHeight: 56, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tonos.linea },
  exito: { width: 62, height: 62, borderRadius: 20, backgroundColor: tonos.verdeSuave, alignItems: "center", justifyContent: "center" },
}));
