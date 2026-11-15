import { useEffect, useRef, useState } from "react";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { Check, Route } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";
import { esquemaViaje, guardarViaje, leerViaje, type Viaje } from "../rutas/datos";
import { Costo, Lecturas } from "../rutas/resumen";
import { useSeguimiento } from "../rutas/seguimiento";
import { crearEstilos, Boton, Pantalla, Texto, estilos, tonos } from "../visual";

type Borrador = Pick<Viaje, "inicioMs" | "segundos" | "metros" | "maximaKmh" | "origen" | "parcial">;

export default function PantallaViaje() {
  const { id, modo } = useLocalSearchParams<{ id?: string; modo?: string }>();
  const router = useRouter();

  if (id) return <EditarViaje id={id} />;
  if (modo === "manual") return <Editor />;
  if (modo === "gps") return <ViajeGuiado />;
  if (modo === "ejemplo") {
    return (
      <Pantalla completa pie={<Boton titulo="Volver a Rutas" alPulsar={() => router.dismissTo("/rutas")} />}>
        <Texto style={estilos.nota}>Viaje de ejemplo</Texto>
        <Texto accessibilityRole="header" style={estilos.titulo}>Una vuelta a El Valle</Texto>
        <Lecturas metros={24000} segundos={1860} kmh={76} etiquetaVelocidad="Vel. máxima" />
        <Costo metros={24000} kmLitro={12} precioLitro={1.1} />
        <Texto style={estilos.nota}>Son datos ficticios. El ejemplo no usa tu ubicación ni aparece en tu historial.</Texto>
      </Pantalla>
    );
  }

  return (
    <Pantalla completa pie={<Boton titulo="Volver a Rutas" secundario alPulsar={() => router.dismissTo("/rutas")} />}>
      <Texto accessibilityRole="header" style={estilos.titulo}>Registrar un viaje</Texto>
      <Boton titulo="Con GPS" alPulsar={() => router.replace("/viaje?modo=gps")} />
      <Boton titulo="A mano" secundario alPulsar={() => router.replace("/viaje?modo=manual")} />
    </Pantalla>
  );
}

function ViajeGuiado() {
  const router = useRouter();
  const viaje = useSeguimiento();

  usePreventRemove(viaje.fase === "viaje", () => {
    viaje.terminar("Terminaste el registro. Revisa el tramo antes de salir.");
  });

  if (viaje.fase === "resumen" && viaje.sesion) {
    const { inicio, medicion } = viaje.sesion;
    return <Editor aviso={viaje.aviso} borrador={{
      inicioMs: inicio, segundos: viaje.segundos, metros: medicion.metros, maximaKmh: medicion.maximaKmh,
      origen: "gps", parcial: medicion.parcial,
    }} />;
  }

  if (viaje.fase === "viaje") {
    const medicion = viaje.sesion?.medicion;
    return (
      <Pantalla completa pie={<Boton titulo="Terminar viaje" compacto alPulsar={() => viaje.terminar()} />}>
        <Texto accessibilityRole="header" style={estilos.titulo}>Viaje en curso</Texto>
        <Texto accessibilityLiveRegion="polite" style={estilos.correcto}>{viaje.estadoSenal}</Texto>
        <Lecturas metros={medicion?.metros ?? null} segundos={viaje.segundos} kmh={viaje.velocidadKmh} etiquetaVelocidad="Velocidad GPS" />
        <Texto style={estilos.nota}>Distancia GPS estimada. Si sales de la app, se detiene el registro.</Texto>
        {medicion?.parcial && <Texto style={estilos.nota}>La ruta tiene un tramo sin lecturas confiables.</Texto>}
      </Pantalla>
    );
  }

  return (
    <Pantalla completa pie={<>
      <Boton titulo={viaje.fase === "permiso" ? "Esperando permiso…" : "Iniciar viaje"} bloqueado={viaje.fase === "permiso"} compacto alPulsar={() => void viaje.iniciar()} />
      <Boton titulo="Volver" secundario alPulsar={() => router.dismissTo("/rutas")} />
    </>}>
      <Route color={tonos.enlace} size={48} />
      <Texto accessibilityRole="header" style={estilos.titulo}>Registra tu recorrido</Texto>
      <Texto style={estilos.bajada}>Usamos tu ubicación para estimar distancia y velocidad mientras tienes el viaje abierto.</Texto>
      <Texto style={estilos.nota}>Inicia antes de salir. Al terminar, tú decides si guardas el resumen. Guarda el viaje antes de cerrar la app.</Texto>
      {!!viaje.aviso && <Texto accessibilityRole="alert" style={estilos.aviso}>{viaje.aviso}</Texto>}
      <Boton titulo="Registrar a mano" secundario bloqueado={viaje.fase === "permiso"} alPulsar={() => router.replace("/viaje?modo=manual")} />
    </Pantalla>
  );
}

function EditarViaje({ id }: { id: string }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const [viaje, cambiarViaje] = useState<Viaje | null>();
  const [fallo, marcarFallo] = useState(false);
  const [intento, reintentar] = useState(0);

  useEffect(() => {
    let activo = true;
    leerViaje(db, id).then(
      (datos) => { if (activo) cambiarViaje(datos); },
      () => { if (activo) marcarFallo(true); }
    );
    return () => { activo = false; };
  }, [db, id, intento]);

  if (viaje) return <Editor key={viaje.id} registro={viaje} />;

  return (
    <Pantalla completa>
      <Texto accessibilityRole="header" style={estilos.titulo}>
        {fallo ? "No pudimos abrir este viaje" : viaje === null ? "No encontramos este viaje" : "Abriendo viaje…"}
      </Texto>
      {fallo && <Boton titulo="Volver a intentar" alPulsar={() => { marcarFallo(false); reintentar(intento + 1); }} />}
      <Boton titulo="Volver a Rutas" secundario alPulsar={() => router.dismissTo("/rutas")} />
    </Pantalla>
  );
}

function leerNumero(texto: string) {
  const valor = texto.trim();
  if (!valor) return null;
  return /^\d+(?:[.,]\d{1,3})?$/.test(valor) ? Number(valor.replace(",", ".")) : NaN;
}

function Editor({ registro, borrador, aviso }: { registro?: Viaje; borrador?: Borrador; aviso?: string }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const [id] = useState(() => registro?.id ?? randomUUID());
  const [inicioMs] = useState(() => registro?.inicioMs ?? borrador?.inicioMs ?? Date.now());
  const [nombre, cambiarNombre] = useState(registro?.nombre ?? "");
  const [rendimiento, cambiarRendimiento] = useState(registro?.kmLitro?.toString() ?? "");
  const [precio, cambiarPrecio] = useState(registro?.precioLitro?.toString() ?? "");
  const [km, cambiarKm] = useState(registro?.metros == null ? "" : (registro.metros / 1000).toString());
  const [minutos, cambiarMinutos] = useState(registro?.segundos == null ? "" : String(Number((registro.segundos / 60).toFixed(3))));
  const [error, cambiarError] = useState("");
  const [guardando, cambiarGuardando] = useState(false);
  const [guardado, confirmarGuardado] = useState(false);
  const [salida, confirmarSalida] = useState(false);
  const [descartado, descartar] = useState(false);
  const [detalles, mostrarDetalles] = useState(false);
  const ocupado = useRef(false);
  const base = registro ?? borrador;
  const gps = base?.origen === "gps";
  const kmLitro = leerNumero(rendimiento);
  const precioLitro = leerNumero(precio);
  const kmManual = leerNumero(km);
  const minManual = leerNumero(minutos);
  const metros = gps ? base.metros : kmManual === null ? null : Math.round(kmManual * 1000);
  const segundos = gps ? base.segundos : minManual === null ? null : Math.round(minManual * 60);
  const cambio = Boolean(borrador || nombre !== (registro?.nombre ?? "")
    || (registro?.metros ?? null) !== metros || (registro?.segundos ?? null) !== segundos
    || (registro?.kmLitro ?? null) !== kmLitro || (registro?.precioLitro ?? null) !== precioLitro);

  usePreventRemove(guardando || (!guardado && !descartado && cambio), () => {
    if (!guardando) confirmarSalida(true);
  });

  useEffect(() => {
    if (descartado) router.dismissTo("/rutas");
  }, [descartado, router]);

  async function guardar() {
    if (ocupado.current) return;
    if (!nombre.trim()) {
      cambiarError("Ponle un nombre para encontrar este viaje después.");
      return;
    }
    if (!gps && metros === null && segundos === null) {
      cambiarError("Añade al menos la distancia o la duración.");
      return;
    }
    const resultado = esquemaViaje.safeParse({
      id, inicioMs, nombre, metros, segundos, maximaKmh: base?.maximaKmh ?? null,
      origen: base?.origen ?? "manual", parcial: base?.parcial ?? false, kmLitro, precioLitro,
    });
    if (!resultado.success) {
      const campo = resultado.error.issues[0]?.path[0];
      const mensajes = {
        metros: "Revisa la distancia en km.",
        segundos: "Revisa la duración en minutos.",
        kmLitro: "Revisa el rendimiento. Usa un valor entre 0.1 y 1000 km/L.",
        precioLitro: "Revisa el precio. Usa un valor entre $0.01 y $1000 por litro.",
      };
      cambiarError(typeof campo === "string" && Object.hasOwn(mensajes, campo)
        ? mensajes[campo as keyof typeof mensajes] : "Revisa los datos del viaje.");
      return;
    }
    ocupado.current = true;
    cambiarGuardando(true);
    cambiarError("");
    try {
      await guardarViaje(db, resultado.data);
      confirmarGuardado(true);
    } catch {
      cambiarError("No pudimos guardar el viaje. Tus datos siguen aquí. Vuelve a intentar.");
    } finally {
      cambiarGuardando(false);
      ocupado.current = false;
    }
  }

  if (guardado) {
    return (
      <Pantalla completa pie={<Boton titulo="Ver mis rutas" alPulsar={() => router.dismissTo("/rutas")} />}>
        <View style={local.confirmacion}><Check color={tonos.verde} size={44} strokeWidth={3} /></View>
        <Texto accessibilityRole="header" accessibilityLiveRegion="polite" style={estilos.titulo}>
          {registro ? "Cambios guardados" : "¡Viaje guardado!"}
        </Texto>
        <Texto style={estilos.bajada}>{nombre.trim()} está en tus rutas.</Texto>
      </Pantalla>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={estilos.fondo}>
      <Pantalla completa>
        <Texto accessibilityRole="header" style={estilos.titulo}>{registro ? "Editar viaje" : gps ? "Tu recorrido" : "Registrar a mano"}</Texto>
        {!!aviso && <Texto accessibilityLiveRegion="polite" style={estilos.nota}>{aviso}</Texto>}
        {!!base?.parcial && <Texto style={estilos.nota}>Registro parcial. El costo solo cubre el tramo registrado.</Texto>}
        {gps && <Lecturas metros={metros} segundos={segundos} kmh={base.maximaKmh} etiquetaVelocidad="Vel. máxima GPS" />}
        <Campo etiqueta="Nombre del viaje" valor={nombre} cambiar={cambiarNombre} ejemplo="Ej. A El Valle" maxLength={65} />
        {!gps && <>
          <Campo etiqueta="Distancia en km" valor={km} cambiar={cambiarKm} decimal />
          <Campo etiqueta="Duración en minutos" valor={minutos} cambiar={cambiarMinutos} decimal />
        </>}
        <Costo metros={metros} kmLitro={kmLitro !== null && kmLitro >= 0.1 && kmLitro <= 1000 ? kmLitro : null}
          precioLitro={precioLitro !== null && precioLitro >= 0.01 && precioLitro <= 1000 ? precioLitro : null}
          parcial={base?.parcial} />
        <Boton titulo={detalles ? "Ocultar datos de combustible" : "Ajustar estimado"} secundario alPulsar={() => mostrarDetalles(!detalles)} />
        {detalles && <>
          <Campo etiqueta="Rendimiento en km/L" valor={rendimiento} cambiar={cambiarRendimiento} ejemplo="Ej. 12" decimal />
          <Campo etiqueta="Precio en dólares por litro" valor={precio} cambiar={cambiarPrecio} ejemplo="Ej. 1.10" decimal />
          <Texto style={estilos.nota}>Usa el rendimiento de tu carro y el precio por litro de tu recibo.</Texto>
        </>}
        {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
        {salida ? <>
          <Texto accessibilityRole="alert" style={estilos.aviso}>¿Salir sin guardar este viaje?</Texto>
          <Boton titulo="Seguir editando" alPulsar={() => confirmarSalida(false)} />
          <Boton titulo="Salir sin guardar" secundario alPulsar={() => descartar(true)} />
        </> : <>
          <Boton titulo={guardando ? "Guardando…" : "Guardar viaje"} compacto bloqueado={guardando} alPulsar={() => void guardar()} />
          <Boton titulo="Volver" secundario bloqueado={guardando} alPulsar={() => router.dismissTo("/rutas")} />
        </>}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}

function Campo({ etiqueta, valor, cambiar, ejemplo, decimal, maxLength = 16 }: {
  etiqueta: string;
  valor: string;
  cambiar: (valor: string) => void;
  ejemplo?: string;
  decimal?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={local.campo}>
      <Texto style={local.etiqueta}>{etiqueta}</Texto>
      <TextInput
        accessibilityLabel={etiqueta}
        value={valor}
        onChangeText={cambiar}
        placeholder={ejemplo}
        placeholderTextColor={tonos.secundario}
        keyboardType={decimal ? "decimal-pad" : "default"}
        maxLength={maxLength}
        style={[estilos.texto, local.entrada]}
      />
    </View>
  );
}

const local = crearEstilos(() => ({
  campo: { gap: 6 },
  etiqueta: { fontWeight: "800" },
  entrada: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: tonos.borde, padding: 10, backgroundColor: tonos.fondo },
  confirmacion: { width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: tonos.verdeSuave },
}));
