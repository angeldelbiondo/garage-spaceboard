import { useCallback, useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from "react";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Check, ChevronRight } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Boton, Pantalla, Texto, estilos, tonos } from "./visual";
import { useGaraje } from "./garaje-contexto";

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

export function Opcion({ rotulo, activa, cambiar }: { rotulo: string; activa: boolean; cambiar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: activa }} onPress={cambiar}
      style={[local.opcion, activa && local.activa]}>
      <Texto style={local.rotulo}>{activa ? "✓ " : ""}{rotulo}</Texto>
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

export function Campo({ etiqueta, valor, cambiar, maximo = 80, modo = "text" }: {
  etiqueta: string; valor: string; cambiar: (texto: string) => void; maximo?: number;
  modo?: "text" | "decimal" | "numeric";
}) {
  return (
    <View style={local.grupo}>
      <Texto style={local.rotulo}>{etiqueta}</Texto>
      <TextInput accessibilityLabel={etiqueta} value={valor} onChangeText={cambiar}
        maxLength={maximo} inputMode={modo} style={[estilos.texto, local.campo]} />
    </View>
  );
}

export function Fecha({ etiqueta = "Fecha (AAAA-MM-DD)", valor, cambiar }: {
  etiqueta?: string; valor: string; cambiar: (fecha: string) => void;
}) {
  return <Campo etiqueta={etiqueta} valor={valor} cambiar={cambiar} maximo={10} />;
}

export function Opcionales({ children, abierto = false }: PropsWithChildren<{ abierto?: boolean }>) {
  const [visible, mostrar] = useState(abierto);
  return (
    <View style={local.grupo}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: visible }}
        onPress={() => mostrar(!visible)} style={local.opcion}>
        <Texto style={local.rotulo}>{visible ? "− Ocultar detalles opcionales" : "+ Detalles opcionales"}</Texto>
      </Pressable>
      {visible && children}
    </View>
  );
}

type Confirmacion = { titulo: string; detalle: string; limpiar?: () => Promise<void> };

export function Editor({ titulo, subtitulo, destino = "/", guardar, borrar, advertencia, children, sucio }: PropsWithChildren<{
  titulo: string; subtitulo?: string; destino?: Href; guardar: () => Promise<Confirmacion>;
  borrar?: () => Promise<Confirmacion>; advertencia?: string; sucio: boolean;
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

  async function ejecutar(accion: () => Promise<Confirmacion>) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    ocupar(true);
    ponerError("");
    try {
      const resultado = await accion();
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
      {error ? <Boton titulo="Volver a intentar la limpieza" bloqueado={ocupado} alPulsar={() => void limpiar()} /> : null}
      <Boton titulo="Listo" bloqueado={ocupado || Boolean(error)} alPulsar={() => router.dismissTo(destino)} />
    </>}>
      <View style={local.exito}><Check size={30} color={tonos.verde} /></View>
      <Texto accessibilityRole="header" style={estilos.titulo}>{confirmacion.titulo}</Texto>
      <Texto style={estilos.correcto}>{confirmacion.detalle}</Texto>
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
    </Pantalla>
  );

  return (
    <KeyboardAvoidingView style={estilos.fondo} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pantalla completa>
        <Texto accessibilityRole="header" style={estilos.titulo}>{titulo}</Texto>
        {!!subtitulo && <Texto style={estilos.bajada}>{subtitulo}</Texto>}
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
          <Boton titulo={ocupado ? "Guardando…" : "Guardar"} bloqueado={ocupado} alPulsar={() => void ejecutar(guardar)} />
          <Boton titulo="Volver" secundario bloqueado={ocupado} alPulsar={() => router.dismissTo(destino)} />
          {borrar && <Boton titulo="Eliminar" secundario bloqueado={ocupado} alPulsar={() => preguntar("borrar")} />}
        </>}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}

const local = StyleSheet.create({
  grupo: { gap: 8 },
  opciones: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  campo: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: "#777777", padding: 10 },
  rotulo: { fontWeight: "800" },
  opcion: { padding: 10, minHeight: 44, justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: tonos.linea },
  activa: { borderColor: tonos.enlace, backgroundColor: tonos.suave },
  fila: { minHeight: 56, padding: 12, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: tonos.linea },
  exito: { width: 62, height: 62, borderRadius: 20, backgroundColor: tonos.verdeSuave, alignItems: "center", justifyContent: "center" },
});
