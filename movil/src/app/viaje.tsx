import { useEffect, useRef, useState } from "react";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { Check } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { esquemaViaje, guardarViaje, leerViaje, type Viaje } from "../rutas/datos";
import { capturarEstimaciones, estimacionAlIniciar, type EstimacionesIniciales } from "../rutas/combustible";
import { Costo, Lecturas } from "../rutas/resumen";
import { useSeguimiento } from "../rutas/seguimiento";
import { Campo, Cuando, Opcion, Opciones } from "../garaje-ui";
import { useGaraje } from "../garaje-contexto";
import { fechaLegible, hoyLocal, type Carro } from "../datos/bitacora";
import { crearEstilos, Boton, Pantalla, Texto, Universo, estilos, tonos } from "../visual";

type Borrador = Pick<Viaje, "inicioMs" | "segundos" | "metros" | "maximaKmh" | "origen" | "parcial">;

export default function PantallaViaje() {
  const { id, modo, carroId } = useLocalSearchParams<{ id?: string; modo?: string; carroId?: string }>();
  const router = useRouter();

  if (id) return <EditarViaje id={id} />;
  if (modo === "manual") return <Editor carroInicial={carroId} />;
  if (modo === "gps") return <ViajeGuiado />;
  if (modo === "ejemplo") {
    return (
      <Pantalla completa pie={<Boton titulo="Volver a Rutas" alPulsar={() => router.dismissTo("/rutas")} />}>
        <Texto style={estilos.nota}>Viaje de ejemplo</Texto>
        <Universo nombre="rutas" titulo="Una vuelta a El Valle" />
        <Lecturas metros={24000} segundos={1860} kmh={76} etiquetaVelocidad="Vel. máxima" />
        <Costo metros={24000} kmLitro={12} precioLitro={1.1} ejemplo />
        <Texto style={estilos.nota}>Son datos ficticios. El ejemplo no usa tu ubicación ni aparece en tu historial.</Texto>
      </Pantalla>
    );
  }

  return (
    <Pantalla completa pie={<Boton titulo="Volver a Rutas" secundario alPulsar={() => router.dismissTo("/rutas")} />}>
      <Universo nombre="rutas" titulo="Registrar un viaje" />
      <Boton titulo="Con GPS" alPulsar={() => router.replace("/viaje?modo=gps")} />
      <Boton titulo="A mano" secundario alPulsar={() => router.replace("/viaje?modo=manual")} />
    </Pantalla>
  );
}

function ViajeGuiado() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { carros, cargando } = useGaraje();
  const viaje = useSeguimiento(inicio => capturarEstimaciones(db, carros, inicio));
  const [carroId, elegirCarro] = useState<string | null>(null);
  const carro = carros.find(c => c.id === carroId);

  usePreventRemove(viaje.fase === "viaje", () => {
    viaje.terminar("Terminaste el registro. Revisa el tramo antes de salir.");
  });

  if (viaje.fase === "resumen" && viaje.sesion) {
    const { inicio, medicion, datosIniciales } = viaje.sesion;
    return <Editor aviso={viaje.aviso} carroInicial={carroId ?? undefined} estimacionesGps={datosIniciales} borrador={{
      inicioMs: inicio, segundos: viaje.segundos, metros: medicion.metros, maximaKmh: medicion.maximaKmh,
      origen: "gps", parcial: medicion.parcial,
    }} />;
  }

  if (viaje.fase === "viaje") {
    const medicion = viaje.sesion?.medicion;
    return (
      <Pantalla completa pie={<Boton titulo="Terminar viaje" compacto alPulsar={() => viaje.terminar()} />}>
        <Universo nombre="rutas" titulo="Viaje en curso" />
        <Texto style={estilos.nota}>{carro?.apodo ?? "Sin carro asociado"}</Texto>
        <Texto accessibilityLiveRegion="polite" style={estilos.correcto}>{viaje.estadoSenal}</Texto>
        <Lecturas metros={medicion?.metros ?? null} segundos={viaje.segundos} kmh={viaje.velocidadKmh} etiquetaVelocidad="Velocidad GPS" />
        <Texto style={estilos.nota}>Distancia GPS estimada. Si sales de la app, se detiene el registro.</Texto>
        {medicion?.parcial && <Texto style={estilos.nota}>La ruta tiene un tramo sin lecturas confiables.</Texto>}
      </Pantalla>
    );
  }

  return (
    <Pantalla completa pie={<>
      <Boton titulo={viaje.fase === "permiso" ? "Esperando permiso…" : "Iniciar viaje"} bloqueado={viaje.fase === "permiso" || cargando || Boolean(carroId && !carro)} compacto alPulsar={() => void viaje.iniciar()} />
      <Boton titulo="Volver" secundario alPulsar={() => router.dismissTo("/rutas")} />
    </>}>
      <Universo nombre="rutas" titulo="Registra tu recorrido"
        bajada="Usamos tu ubicación para estimar distancia y velocidad mientras tienes el viaje abierto." />
      <Texto style={estilos.nota}>Inicia antes de salir. Al terminar, tú decides si guardas el resumen. Guarda el viaje antes de cerrar la app.</Texto>
      <ElegirCarro carros={carros} carroId={carroId} elegir={elegirCarro} bloqueado={viaje.fase === "permiso"} />
      {!!viaje.aviso && <Texto accessibilityRole="alert" style={estilos.aviso}>{viaje.aviso}</Texto>}
      <Boton titulo="Registrar a mano" secundario bloqueado={viaje.fase === "permiso"}
        alPulsar={() => router.replace({ pathname: "/viaje", params: { modo: "manual", carroId: carro?.id } })} />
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
      <Universo nombre="rutas" titulo={fallo ? "No pudimos abrir este viaje" : viaje === null ? "No encontramos este viaje" : "Abriendo viaje…"} />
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

function ElegirCarro({ carros, carroId, elegir, bloqueado }: {
  carros: Carro[]; carroId: string | null; elegir: (id: string | null) => void; bloqueado?: boolean;
}) {
  return <View style={{ gap: 8 }}>
    <Texto accessibilityRole="header" style={estilos.subtitulo}>¿En qué carro fue el viaje?</Texto>
    {carros.length ? <Texto style={estilos.nota}>Elige el carro para estimar el combustible con tus datos del Garaje.</Texto>
      : <Texto style={estilos.nota}>Puedes registrar el viaje sin carro. Agrega uno en Garaje para estimar combustible en próximos viajes.</Texto>}
    <Opciones>
      <Opcion universo="rutas" rotulo="Sin carro asociado" activa={carroId === null} bloqueada={bloqueado} cambiar={() => elegir(null)} />
      {carros.map(carro => <Opcion key={carro.id} rotulo={carro.apodo} activa={carroId === carro.id}
        universo="rutas" bloqueada={bloqueado} cambiar={() => elegir(carro.id)} />)}
    </Opciones>
  </View>;
}

function Editor({ registro, borrador, aviso, carroInicial, estimacionesGps }: {
  registro?: Viaje; borrador?: Borrador; aviso?: string; carroInicial?: string; estimacionesGps?: EstimacionesIniciales;
}) {
  const router = useRouter();
  const db = useSQLiteContext();
  const [id] = useState(() => registro?.id ?? randomUUID());
  const [capturaMs] = useState(() => registro?.inicioMs ?? borrador?.inicioMs ?? Date.now());
  const fechaCaptura = hoyLocal(new Date(capturaMs));
  const [fecha, cambiarFecha] = useState(() => registro?.fechaLocal ?? fechaCaptura);
  const comienzoDia = new Date(fecha + "T00:00:00").getTime();
  const fechaValida = comienzoDia > 0 && fecha <= fechaCaptura;
  const historico = registro ? registro.corteConsumo === "dia-anterior" : fechaValida && fecha < fechaCaptura;
  const inicioMs = historico && !registro ? comienzoDia : capturaMs;
  const [nombre, cambiarNombre] = useState(registro?.nombre ?? "");
  const { carros, cargando } = useGaraje();
  const [carroId, elegirCarro] = useState<string | null>(carroInicial ?? null);
  const [intento, reintentar] = useState(0);
  const [capturaManual, ponerCapturaManual] = useState<{ intento: number; datos: EstimacionesIniciales }>();
  const [lectura, ponerLectura] = useState<{ carro: Carro; fecha: string; intento: number; estimacion: Awaited<ReturnType<typeof estimacionAlIniciar>> | null }>();
  const [km, cambiarKm] = useState(registro?.metros == null ? "" : (registro.metros / 1000).toString());
  const [minutos, cambiarMinutos] = useState(registro?.segundos == null ? "" : String(Number((registro.segundos / 60).toFixed(3))));
  const [error, cambiarError] = useState("");
  const [guardando, cambiarGuardando] = useState(false);
  const [guardado, confirmarGuardado] = useState(false);
  const [salida, confirmarSalida] = useState(false);
  const [descartado, descartar] = useState(false);
  const ocupado = useRef(false);
  const base = registro ?? borrador;
  const gps = base?.origen === "gps";
  const opcionesCarro = estimacionesGps ? carros.filter(c => estimacionesGps.has(c.id)) : carros;
  const carro = registro ? undefined : opcionesCarro.find(c => c.id === carroId);
  const vigente = lectura?.carro === carro && lectura?.fecha === fecha && lectura?.intento === intento ? lectura : undefined;
  const datosIniciales = estimacionesGps ?? (capturaManual?.intento === intento ? capturaManual?.datos : undefined);
  const estimacionCarro = historico ? vigente?.estimacion : carro ? datosIniciales?.get(carro.id) : undefined;
  const estimacion = registro ?? estimacionCarro;
  const kmLitro = estimacion?.kmLitro ?? null;
  const precioLitro = estimacion?.precioLitro ?? null;
  const contexto = registro ? registro.contexto : estimacion?.contexto ?? null;
  const faltaCarro = !registro && Boolean(carroId && !carro);
  const faltaLectura = !registro && Boolean(carroId && !estimacionCarro);
  useEffect(() => {
    if (registro || estimacionesGps || cargando || capturaManual?.intento === intento) return;
    let activo = true;
    void capturarEstimaciones(db, carros, capturaMs).then(datos => {
      if (activo) ponerCapturaManual({ intento, datos });
    });
    return () => { activo = false; };
  }, [capturaManual, capturaMs, cargando, carros, db, estimacionesGps, intento, registro]);
  useEffect(() => {
    if (!carro || !fechaValida || !historico) return;
    let activo = true;
    estimacionAlIniciar(db, carro, inicioMs, fecha, historico).then(
      estimacion => { if (activo) ponerLectura({ carro, fecha, intento, estimacion }); },
      () => { if (activo) ponerLectura({ carro, fecha, intento, estimacion: null }); },
    );
    return () => { activo = false; };
  }, [carro, db, fecha, fechaValida, historico, inicioMs, intento]);
  const kmManual = leerNumero(km);
  const minManual = leerNumero(minutos);
  const metros = gps ? base.metros : kmManual === null ? null : Math.round(kmManual * 1000);
  const segundos = gps ? base.segundos : minManual === null ? null : Math.round(minManual * 60);
  const cambio = Boolean(borrador || nombre !== (registro?.nombre ?? "")
    || (registro?.metros ?? null) !== metros || (registro?.segundos ?? null) !== segundos
    || (!registro && (carroId !== null || fecha !== fechaCaptura)));

  usePreventRemove(guardando || (!guardado && !descartado && cambio), () => {
    if (!guardando) confirmarSalida(true);
  });

  useEffect(() => {
    if (descartado) router.dismissTo("/rutas");
  }, [descartado, router]);

  async function guardar() {
    if (ocupado.current || faltaLectura || (!registro && !fechaValida)) return;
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
      fechaLocal: registro ? registro.fechaLocal : fecha,
      corteConsumo: registro ? registro.corteConsumo : historico ? "dia-anterior" : gps ? "inicio" : "registro-manual",
      origen: base?.origen ?? "manual", parcial: base?.parcial ?? false, kmLitro, precioLitro, contexto,
    });
    if (!resultado.success) {
      const campo = resultado.error.issues[0]?.path[0];
      const mensajes = {
        metros: "Revisa la distancia en km.",
        segundos: "Revisa la duración en minutos.",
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
        <View accessibilityLiveRegion="polite"><Universo nombre="rutas" titulo={registro ? "Cambios guardados" : "¡Viaje guardado!"} /></View>
        <Texto style={estilos.bajada}>{nombre.trim()} está en tus rutas.</Texto>
      </Pantalla>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={estilos.fondo}>
      <Pantalla completa>
        <Universo nombre="rutas" titulo={registro ? "Editar viaje" : gps ? "Tu recorrido" : "Registrar a mano"} />
        {!!aviso && <Texto accessibilityLiveRegion="polite" style={estilos.nota}>{aviso}</Texto>}
        {!!base?.parcial && <Texto style={estilos.nota}>Registro parcial. El costo solo cubre el tramo registrado.</Texto>}
        {gps && <Lecturas metros={metros} segundos={segundos} kmh={base.maximaKmh} etiquetaVelocidad="Vel. máxima GPS" />}
        {gps && (!registro || registro.contexto !== undefined) && <Texto style={estilos.nota}>
          Para estimar usamos las cargas registradas al iniciar el GPS.
        </Texto>}
        <Campo etiqueta="¿Cómo se llama este viaje?" ayuda="Un nombre para encontrarlo después, por ejemplo: A El Valle."
          valor={nombre} cambiar={cambiarNombre} maximo={65} />
        {registro?.fechaLocal && <Texto style={estilos.nota}>Fecha del viaje · {fechaLegible(registro.fechaLocal)}</Texto>}
        {!gps && <>
          {!registro && <Cuando universo="rutas" etiqueta="¿Cuándo fue el viaje?" valor={fecha} cambiar={cambiarFecha} />}
          {!registro && fecha && !fechaValida && <Texto accessibilityRole="alert" style={estilos.aviso}>Elige una fecha válida hasta hoy.</Texto>}
          {historico && <Texto style={estilos.nota}>Como el viaje no tiene hora registrada, usamos cargas de días anteriores.</Texto>}
          {!historico && (!registro || registro.contexto !== undefined) && <Texto style={estilos.nota}>
            Para estimar usamos las cargas disponibles al abrir el registro manual. La hora de apertura no indica la hora de salida.
          </Texto>}
          {historico && contexto?.consumo?.tipo === "referencia" && <Texto style={estilos.nota}>
            {registro ? "La referencia corresponde a la versión confirmada en Garaje al guardar el viaje."
              : "La referencia corresponde a la versión que tienes confirmada en Garaje."}
          </Texto>}
          <Campo etiqueta="¿Cuántos km recorriste?" ayuda="La distancia de este viaje. Puedes guardar solo la duración si no la sabes."
            valor={km} cambiar={cambiarKm} modo="decimal" maximo={16} />
          <Campo etiqueta="¿Cuántos minutos duró?" ayuda="La duración del viaje, por ejemplo: 30. Puedes guardar solo la distancia."
            valor={minutos} cambiar={cambiarMinutos} modo="decimal" maximo={16} />
        </>}
        {!registro && <ElegirCarro carros={opcionesCarro} carroId={carroId} elegir={elegirCarro} bloqueado={guardando} />}
        {!registro && !fechaValida ? null
          : faltaCarro && cargando ? <Texto accessibilityLiveRegion="polite" style={estilos.nota}>Abriendo tu garaje…</Texto>
          : faltaCarro ? <Texto accessibilityRole="alert" style={estilos.aviso}>El carro elegido ya no está disponible. Elige otro o guarda el viaje sin carro.</Texto>
          : faltaLectura ? estimacionCarro === null ? <>
            <Texto accessibilityRole="alert" style={estilos.aviso}>{estimacionesGps
              ? "No pudimos capturar los datos de este carro al iniciar. Puedes elegir otro o guardar el viaje sin carro."
              : "No pudimos leer los datos del carro. Vuelve a intentar o continúa sin carro."}</Texto>
            {!estimacionesGps && <Boton titulo="Volver a intentar" secundario alPulsar={() => reintentar(intento + 1)} />}
          </> : <Texto accessibilityLiveRegion="polite" style={estilos.nota}>Leyendo datos del carro…</Texto>
            : <Costo metros={metros} kmLitro={kmLitro} precioLitro={precioLitro} contexto={contexto}
                parcial={base?.parcial} manualHoy={!gps && !historico} />}
        {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
        {salida ? <>
          <Texto accessibilityRole="alert" style={estilos.aviso}>¿Salir sin guardar este viaje?</Texto>
          <Boton titulo="Seguir editando" alPulsar={() => confirmarSalida(false)} />
          <Boton titulo="Salir sin guardar" secundario alPulsar={() => descartar(true)} />
        </> : <>
          <Boton titulo={guardando ? "Guardando…" : "Guardar viaje"} compacto bloqueado={guardando || faltaLectura || (!registro && !fechaValida)} alPulsar={() => void guardar()} />
          <Boton titulo="Volver" secundario bloqueado={guardando} alPulsar={() => router.dismissTo("/rutas")} />
        </>}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}

const local = crearEstilos(() => ({
  confirmacion: { width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: tonos.verdeSuave },
}));
