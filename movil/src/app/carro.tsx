import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { ArrowLeft, Check } from "lucide-react-native";
import { useCallback, useState, type PropsWithChildren, type ReactNode } from "react";
import { Linking, Pressable, View } from "react-native";
import { CarroIlustrado } from "../carro-ilustrado";
import { carrocerias, coloresCarro, type Carroceria, type ColorCarro } from "../datos/apariencia";
import { fotoModelo, tienePintura } from "../datos/foto-modelo";
import { especificacionesDe } from "../datos/especificaciones-carga";
import { borrarCarro, cantidad, combustibles, guardarCarro, leerCarro, type Carro, type Combustible } from "../datos/bitacora";
import { identidadConsumo, referenciaDe, versionesDe } from "../datos/consumo";
import {
  aniosPara, cilindradas, crearCatalogo, leerMotor, motorTexto, nombreSugerido, generacionPara, nombreGeneracion,
  etiquetaMotor, claveTransmision, transmisionTexto, tracciones, type DatosVehiculos, type Modelo, type MotorReal, type Traccion,
} from "../datos/vehiculos";
import { Adjuntos, limpiarFotos, useFotos, VistaFoto } from "../fotos-ui";
import { useGaraje } from "../garaje-contexto";
import { Campo, Editor, EstadoLectura, Fila, Opcion, Opciones, useLectura } from "../garaje-ui";
import { crearEstilos, Boton, Pantalla, Texto, Universo, estilos, tonos } from "../visual";

/*
 * Una pregunta por pantalla: marca → modelo → forma si falta → color → año → motor → km.
 * Editar abre un resumen y cada fila vuelve a su pregunta.
 */
let catalogo: ReturnType<typeof crearCatalogo> | undefined;
const leerCatalogo = () => (catalogo ??= crearCatalogo(require("../datos/vehiculos.json") as DatosVehiculos));

type Paso = "marca" | "modelo" | "forma" | "color" | "anio" | "motor" | "transmision" | "traccion" | "km" | "resumen" | "consumo";
const orden: Paso[] = ["marca", "modelo", "forma", "color", "anio", "motor", "transmision", "traccion", "km"];

export default function RutaCarro() {
  const { id, seccion, origen } = useLocalSearchParams<{ id?: string; seccion?: string; origen?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const leer = useCallback(async () => id ? leerCarro(db, id) : null, [db, id]);
  const lectura = useLectura(leer);
  if (lectura.datos === undefined) return <Pantalla completa><EstadoLectura fallo={lectura.fallo} reintentar={lectura.reintentar} /></Pantalla>;
  if (id && !lectura.datos) return <Pantalla completa>
    <Texto style={estilos.aviso}>Este carro ya no está en tu garaje.</Texto>
    <Boton titulo="Volver al garaje" alPulsar={() => router.dismissTo("/")} />
  </Pantalla>;
  const destino: Href = id && origen === "consumo" ? { pathname: "/panel", params: { carroId: id, dato: "consumo" } }
    : id && origen === "ficha" ? { pathname: "/ficha", params: { carroId: id } } : "/";
  return <Asistente key={id ?? "nuevo"} carro={lectura.datos ?? undefined} abrirConsumo={seccion === "consumo"} destino={destino} />;
}

function Asistente({ carro, abrirConsumo, destino }: { carro?: Carro; abrirConsumo: boolean; destino: Href }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const { recargar } = useGaraje();
  const nuevo = !carro;
  const [id] = useState(() => carro?.id ?? randomUUID());
  const [paso, ir] = useState<Paso>(nuevo ? "marca" : abrirConsumo ? "consumo" : "resumen");
  const [marca, ponerMarca] = useState(carro?.marca ?? "");
  const [modelo, ponerModelo] = useState(carro?.modelo ?? "");
  const referencia = fotoModelo(marca, modelo);
  const [rango, ponerRango] = useState<Modelo | null>(null);
  const [carroceria, ponerCarroceria] = useState<Carroceria | null>(carro?.carroceria ?? null);
  const [color, ponerColor] = useState<ColorCarro>(carro?.color ?? "plata");
  const [necesitaForma, pedirForma] = useState(!carro?.carroceria);
  const [anio, ponerAnio] = useState<number | null>(carro?.anio ?? null);
  const generacion = generacionPara(especificacionesDe(marca), marca, modelo, anio);
  const [manual, usarManual] = useState(false);
  const [motorElegido, elegirMotor] = useState<number | null>(null);
  const [transmision, ponerTransmision] = useState<string | null>(carro?.transmision ?? null);
  const [traccion, ponerTraccion] = useState<Traccion | null>(carro?.traccion ?? null);
  const pasos = orden.filter((p) => (p !== "forma" || necesitaForma)
    && (p !== "transmision" || (generacion?.transmisiones.length ?? 0) > 1)
    && (p !== "traccion" || (generacion?.traccion.length ?? 0) > 1));
  const [combustible, ponerCombustible] = useState<Combustible>(carro?.combustible ?? "gasolina");
  const motorInicial = leerMotor(carro?.motor ?? null);
  const [litros, ponerLitros] = useState<number | null>(motorInicial.litros);
  const [turbo, ponerTurbo] = useState(motorInicial.turbo);
  const [motorOriginal, conservarMotor] = useState(carro?.motor ?? null);
  const personalizado = carro && carro.apodo !== nombreSugerido(carro.marca, carro.modelo) ? carro.apodo : "";
  const [apodo, ponerApodo] = useState(personalizado);
  const [km, ponerKm] = useState("");
  const [error, ponerError] = useState("");
  const [guardando, guardar] = useState(false);
  const [listo, terminar] = useState(false);
  const [seleccion, seleccionar] = useState(() => ({
    id: carro?.referenciaConsumoId ?? null,
    identidad: carro ? identidadConsumo(carro) : "",
  }));
  const fotos = useFotos(carro?.foto ? [carro.foto] : []);
  const fotoPersonal = fotos.fotos[0];
  const vistaColor = fotoPersonal
    ? <View style={{ width: 260, maxWidth: "100%" }}><VistaFoto key={fotoPersonal.archivo} {...fotoPersonal} etiqueta="Tu foto del carro" altura={150} /></View>
    : <CarroIlustrado marca={marca} modelo={modelo} carroceria={carroceria} color={color} tamano={260} />;

  const motor = combustible === "electrico" ? null : motorOriginal ?? motorTexto(litros, turbo);
  const identidad = { marca: marca.trim() || null, modelo: modelo.trim() || null, anio, combustible, motor, transmision, traccion, carroceria };
  const claveConsumo = identidadConsumo(identidad);
  const referenciaConsumoId = seleccion.identidad === claveConsumo ? seleccion.id : null;
  const opcionesConsumo = versionesDe(identidad);
  const referenciaActual = referenciaDe({ ...identidad, referenciaConsumoId });
  const datos = (foto: string | null): Carro => ({
    ...identidad, id, foto, color, referenciaConsumoId,
    fotoEncuadre: foto && foto === carro?.foto ? carro.fotoEncuadre : null,
    kmLitroEstimado: carro?.kmLitroEstimado ?? null,
    apodo: apodo.trim() || nombreSugerido(marca.trim(), modelo.trim()) || carro?.apodo || "Mi carro",
  });
  const siguiente = (actual: Paso) => ir(nuevo ? pasos[pasos.indexOf(actual) + 1] : "resumen");
  const atras = (actual: Paso) => {
    if (!nuevo) return ir("resumen");
    if (actual === "marca") return router.back();
    ir(pasos[pasos.indexOf(actual) - 1]);
  };
  const limpiarVersion = () => {
    conservarMotor(null);
    ponerLitros(null); ponerTurbo(false); elegirMotor(null); usarManual(false); ponerTransmision(null); ponerTraccion(null);
  };
  const seleccionarMotor = (m: MotorReal, indice: number) => {
    conservarMotor(null);
    elegirMotor(indice); ponerLitros(m.litros); ponerTurbo(m.turbo);
    if (m.combustible) ponerCombustible(m.combustible);
  };

  async function guardarNuevo(conKm: boolean) {
    const lectura = conKm ? cantidad(km) : null;
    if (conKm && (lectura === null || !Number.isFinite(lectura))) return ponerError("Escribe los km del tablero, solo con números.");
    guardar(true);
    ponerError("");
    try {
      await guardarCarro(db, datos(null), false, lectura);
      await recargar(id);
      terminar(true);
    } catch (err) {
      ponerError(err instanceof Error ? err.message : "No pudimos guardar el carro. Vuelve a intentar.");
    } finally {
      guardar(false);
    }
  }

  if (listo) return (
    <Pantalla completa pie={<Boton titulo="Ir a mi garaje" alPulsar={() => router.dismissTo("/")} />}>
      <View style={local.exito}><Check size={30} color={tonos.verde} /></View>
      <CarroIlustrado marca={marca} modelo={modelo} carroceria={carroceria} color={color} tamano={260} />
      <Texto accessibilityRole="header" style={estilos.titulo}>¡Listo!</Texto>
      <Texto style={estilos.correcto}>{datos(null).apodo} ya está en tu garaje.</Texto>
      <Texto style={estilos.bajada}>Usa Registrar para anotar su próxima carga o mantenimiento. Toca el carro en Mi garaje para abrir su ficha y poner tu foto.</Texto>
    </Pantalla>
  );

  if (paso === "marca") return <PasoMarca pasos={pasos} paso="marca" nuevo={nuevo} atras={() => atras("marca")} elegir={(valor) => {
    if (valor !== marca) { ponerModelo(""); ponerRango(null); limpiarVersion(); }
    ponerMarca(valor);
    ir("modelo");
  }} />;

  if (paso === "modelo") return <PasoModelo pasos={pasos} nuevo={nuevo} marca={marca} atras={() => (nuevo ? ir("marca") : ir("resumen"))} elegir={(valor, info) => {
    if (valor !== modelo) limpiarVersion();
    ponerModelo(valor);
    ponerRango(info);
    ponerCarroceria(info?.carroceria ?? null);
    pedirForma(!info?.carroceria);
    ir(info?.carroceria ? (nuevo ? "color" : "resumen") : "forma");
  }} />;

  if (paso === "forma") return <Pregunta pasos={pasos} paso="forma" nuevo={nuevo} titulo="¿Qué forma tiene?"
    ayuda="Elige la silueta que más se parece a tu carro. Puedes cambiarla después." atras={() => atras("forma")}
    pie={<Boton titulo="Continuar" bloqueado={!carroceria} alPulsar={() => siguiente("forma")} />}>
    {referencia && <CarroIlustrado marca={marca} modelo={modelo} carroceria={carroceria} color={color} tamano={260} />}
    <View style={local.rejilla}>
      {(Object.keys(carrocerias) as Carroceria[]).map((forma) => <Pressable key={forma} accessibilityRole="button"
        accessibilityLabel={carrocerias[forma]} accessibilityState={{ selected: carroceria === forma }} aria-pressed={carroceria === forma} onPress={() => ponerCarroceria(forma)}
        style={[local.silueta, carroceria === forma && local.elegida]}>
        <CarroIlustrado carroceria={forma} color={color} tamano={110} />
        <Texto style={local.rotulo}>{carroceria === forma ? "✓ " : ""}{carrocerias[forma]}</Texto>
      </Pressable>)}
    </View>
  </Pregunta>;

  if (paso === "color") return <Pregunta pasos={pasos} paso="color" nuevo={nuevo} titulo="¿De qué color es tu carro?"
    ayuda={fotoPersonal ? "Guardamos el color que elijas. Tu foto se muestra tal como la guardaste."
      : referencia ? tienePintura(referencia.archivo) ? "Toca una muestra para ver una simulación del color en la foto de referencia."
        : "Guardamos el color que elijas. Esta foto de referencia conserva su pintura original."
        : "Toca una muestra para ver el color en una ilustración de la forma de tu carro."} atras={() => atras("color")}
    pie={<Boton titulo="Continuar" alPulsar={() => siguiente("color")} />}>
    <View style={local.vistaPrevia}>{vistaColor}</View>
    <Texto accessibilityLiveRegion="polite" style={estilos.subtitulo}>{coloresCarro[color]}</Texto>
    <View style={local.rejilla}>
      {(Object.keys(coloresCarro) as ColorCarro[]).map((pintura) => <Pressable key={pintura} accessibilityRole="button"
        accessibilityLabel={coloresCarro[pintura]} accessibilityState={{ selected: color === pintura }} aria-pressed={color === pintura} onPress={() => ponerColor(pintura)}
        style={[local.muestra, color === pintura && local.elegida]}>
        <View style={[local.pintura, { backgroundColor: tonos.pinturas[pintura] }]} />
        <Texto style={local.rotulo}>{color === pintura ? "✓ " : ""}{coloresCarro[pintura]}</Texto>
      </Pressable>)}
    </View>
  </Pregunta>;

  if (paso === "anio") {
    const anios = aniosPara(rango);
    return (
      <Pregunta pasos={pasos} paso="anio" nuevo={nuevo} titulo={`¿De qué año es tu ${modelo || marca}?`} atras={() => atras("anio")}
        ayuda="El año del modelo. Lo dice la factura o el registro del carro."
        pie={<Boton titulo="No sé el año" secundario alPulsar={() => { if (anio !== null) limpiarVersion(); ponerAnio(null); siguiente("anio"); }} />}>
        <Opciones>
          {anios.map((valor) => <Opcion key={valor} rotulo={String(valor)} activa={anio === valor}
            cambiar={() => { if (valor !== anio) limpiarVersion(); ponerAnio(valor); siguiente("anio"); }} />)}
        </Opciones>
      </Pregunta>
    );
  }

  if (paso === "motor") return (
    <Pregunta pasos={pasos} paso="motor" nuevo={nuevo} titulo={generacion && !manual ? `Motores de la ${nombreGeneracion(generacion.nombre)} (${generacion.desde}–${generacion.hasta ?? "actualidad"})` : "¿Qué motor tiene?"} atras={() => atras("motor")}
      ayuda={generacion && !manual ? "Opciones globales de esta generación; no todas se vendieron en Panamá. Confirma tu versión en el manual o registro del carro." : "Sirve para identificar la versión de tu carro. Si no sabes el tamaño, déjalo sin marcar y lo cambias después."}
      pie={<><Boton titulo="Continuar" alPulsar={() => {
        if (generacion?.transmisiones.length === 1) ponerTransmision(claveTransmision(generacion.transmisiones[0]));
        if (generacion?.traccion.length === 1) ponerTraccion(generacion.traccion[0]);
        siguiente("motor");
      }} />{generacion && <Opcion rotulo="No aparece el mío" activa={manual} cambiar={() => { usarManual(true); elegirMotor(null); }} />}</>}>
      {generacion && <>
        <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL(`${generacion.url}?oldid=${generacion.revid}`).catch(() => ponerError("No pudimos abrir Wikipedia. Puedes seguir y consultar la fuente después.")); }} style={local.fuente}>
          <Texto style={{ color: tonos.universos.garaje.tinta }}>Según Wikipedia</Texto>
        </Pressable>
        {!manual && <>
          <Texto style={estilos.nota}>{["diesel", "gasolina", "hibrido", "electrico"].filter(c => generacion.motores.some(m => m.combustible === c)).map(c => combustibles[c as Combustible]).join(" \u00b7 ")}</Texto>
          {(["diesel", "gasolina", "hibrido", "electrico", null] as const).map(grupo => {
            const motores = generacion.motores.map((m, indice) => ({ m, indice })).filter(({ m }) => m.combustible === grupo);
            return motores.length ? <View key={grupo ?? "sin-dato"} style={{ gap: 12 }}>
              <Texto accessibilityRole="header" style={estilos.nota}>{grupo ? combustibles[grupo] : "Sin combustible indicado"}</Texto>
              {motores.map(({ m, indice }) => <Pressable key={indice} accessibilityRole="button" accessibilityState={{ selected: motorElegido === indice }}
            accessibilityLabel={[etiquetaMotor(m), m.codigo, m.hp ? `${m.hp} hp` : null, m.kW ? `${m.kW} kW` : null].filter(Boolean).join(" · ")}
            onPress={() => seleccionarMotor(m, indice)} style={[local.motorReal, motorElegido === indice && local.elegida]}>
            <Texto style={local.rotulo}>{motorElegido === indice ? "✓ " : ""}{etiquetaMotor(m)}</Texto>
            {!!(m.codigo || m.hp || m.kW) && <Texto style={estilos.nota}>{[m.codigo, m.hp ? `${m.hp} hp` : null, m.kW ? `${m.kW} kW` : null].filter(Boolean).join(" · ")}</Texto>}
          </Pressable>)}
            </View> : null;
          })}
        </>}
        {generacion.transmisiones.length === 1 && <Texto style={estilos.nota}>Transmisión de esta generación: {transmisionTexto(claveTransmision(generacion.transmisiones[0]))}</Texto>}
        {generacion.traccion.length === 1 && <Texto style={estilos.nota}>Tracción de esta generación: {tracciones[generacion.traccion[0]]}</Texto>}
        {manual && <Boton titulo="Ver motores de esta generación" secundario alPulsar={() => usarManual(false)} />}
      </>}
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
      <Texto style={local.rotulo}>¿Qué combustible usa?</Texto>
      <Texto style={estilos.nota}>{generacion && !manual ? "Al elegir un motor completamos el combustible si la fuente lo indica. Puedes corregirlo aquí." : "Confírmalo en el registro o manual de tu carro. Puedes cambiarlo después."}</Texto>
      <Opciones>
        {(Object.keys(combustibles) as Combustible[]).map((valor) => <Opcion key={valor} rotulo={combustibles[valor]}
          activa={combustible === valor} cambiar={() => ponerCombustible(valor)} />)}
      </Opciones>
      {(!generacion || manual) && combustible !== "electrico" && <>
        <Texto style={local.rotulo}>¿De cuántos litros es el motor?</Texto>
        <Texto style={estilos.nota}>Suele estar escrito atrás del carro o en el manual, por ejemplo 1.5 o 2.0.</Texto>
        <Opciones>
          {cilindradas.map((valor) => <Opcion key={valor} rotulo={`${valor.toFixed(1)} L`} activa={litros === valor}
            cambiar={() => { conservarMotor(null); ponerLitros(litros === valor ? null : valor); }} />)}
        </Opciones>
        <Opciones><Opcion rotulo="Tiene turbo" activa={turbo} cambiar={() => { conservarMotor(null); ponerTurbo(!turbo); }} /></Opciones>
      </>}
    </Pregunta>
  );

  if (paso === "transmision" || paso === "traccion") {
    const esCaja = paso === "transmision";
    const opciones = esCaja ? (generacion?.transmisiones ?? []).map((c) => [claveTransmision(c), transmisionTexto(claveTransmision(c))])
      : (generacion?.traccion ?? []).map((t) => [t, tracciones[t]]);
    return <Pregunta pasos={pasos} paso={paso} nuevo={nuevo} titulo={esCaja ? "¿Qué transmisión tiene?" : "¿Qué tracción tiene?"} atras={() => atras(paso)}
      ayuda={esCaja ? "Elige la caja de tu carro. Son opciones de toda la generación; el artículo no confirma cada combinación con el motor." : "Indica qué ruedas reciben la fuerza del motor. Son opciones globales; confirma tu carro en el manual."}
      pie={<Boton titulo="Continuar" alPulsar={() => siguiente(paso)} />}>
      <Opciones>{opciones.map(([valor, rotulo]) => <Opcion key={valor} rotulo={rotulo} activa={(esCaja ? transmision : traccion) === valor}
        cambiar={() => esCaja ? ponerTransmision(valor) : ponerTraccion(valor as Traccion)} />)}
        <Opcion rotulo={esCaja ? "No sé la transmisión" : "No sé la tracción"} activa={(esCaja ? transmision : traccion) === null}
          cambiar={() => esCaja ? ponerTransmision(null) : ponerTraccion(null)} />
      </Opciones>
    </Pregunta>;
  }

  if (paso === "consumo") {
    const volver = () => ir(nuevo ? "km" : "resumen");
    const elegir = (id: string | null) => {
      seleccionar({ id, identidad: claveConsumo });
      volver();
    };
    return <Pantalla completa pie={<Boton titulo={nuevo ? "Volver a kilometraje" : "Volver al resumen"} secundario alPulsar={volver} />}>
      <Universo nombre="garaje" titulo="¿Cuál es la versión de tu carro?" bajada={anio ? `${marca} ${modelo} ${anio}` : "Referencia de consumo"} />
      {opcionesConsumo.length ? <>
        <Texto style={estilos.bajada}>Confirma la versión y el mercado original en los documentos de tu carro. La cifra publicada servirá como referencia hasta que midas tu consumo.</Texto>
        {opcionesConsumo.map((fila) => <Opcion key={fila.id} rotulo={`${fila.version} · ${fila.mercado}`}
          activa={referenciaConsumoId === fila.id} cambiar={() => elegir(fila.id)} />)}
        <Boton titulo={referenciaConsumoId ? "Quitar referencia" : "Seguir sin referencia"} secundario alPulsar={() => elegir(null)} />
      </> : <Texto style={estilos.bajada}>{!marca || !modelo || !anio
        ? "Completa marca, modelo y año para buscar una referencia."
        : "Todavía no hay una referencia para estos datos. Puedes medir tu consumo con tus propias cargas."}</Texto>}
      {!opcionesConsumo.length && referenciaConsumoId && <Boton titulo="Quitar referencia" secundario alPulsar={() => elegir(null)} />}
    </Pantalla>;
  }

  if (paso === "km") return (
    <Pregunta pasos={pasos} paso="km" nuevo={nuevo} titulo="¿Cuántos km marca hoy?" atras={() => atras("km")}
      ayuda="Es el número del odómetro, en el tablero detrás del volante. Con esto sabemos cuándo te toca cada mantenimiento."
      pie={<>
        <Boton titulo={guardando ? "Guardando…" : "Guardar carro"} bloqueado={guardando || !km.trim()} alPulsar={() => void guardarNuevo(true)} />
        <Boton titulo="Lo pongo después" secundario bloqueado={guardando} alPulsar={() => void guardarNuevo(false)} />
      </>}>
      <Campo etiqueta="Kilómetros en el tablero" valor={km} cambiar={ponerKm} modo="numeric" maximo={7} grande />
      {opcionesConsumo.length > 0 && <Fila titulo="Referencia de consumo (opcional)"
        detalle={referenciaActual ? `${referenciaActual.version} · ${referenciaActual.mercado}` : "Elegir versión"} abrir={() => ir("consumo")} />}
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
    </Pregunta>
  );

  // Resumen para editar un carro guardado.
  const sucio = marca !== (carro?.marca ?? "") || modelo !== (carro?.modelo ?? "") || anio !== (carro?.anio ?? null)
    || combustible !== carro?.combustible || motor !== (carro?.motor ?? null) || apodo !== personalizado || fotos.cambio
    || color !== carro?.color || carroceria !== carro?.carroceria || transmision !== carro?.transmision || traccion !== carro?.traccion
    || referenciaConsumoId !== (carro?.referenciaConsumoId ?? null);
  return (
    <Editor universo="garaje" titulo="Editar carro" subtitulo={datos(null).apodo} sucio={sucio} destino={destino}
      guardar={async () => {
        const limpiar = await fotos.persistir((archivos) => guardarCarro(db, datos(archivos[0] ?? null), true));
        await recargar(id);
        return { titulo: "Carro actualizado", detalle: `${datos(null).apodo} quedó al día en tu garaje.`, limpiar };
      }}
      advertencia="¿Eliminar este carro con todo su historial, incluidos viajes asociados, recordatorios y fotos? No se puede deshacer."
      borrar={async () => {
        const archivos = await borrarCarro(db, id);
        void recargar();
        return { titulo: "Carro eliminado", detalle: "El carro se quitó de tu garaje.", limpiar: () => limpiarFotos(archivos), destino: "/" };
      }}>
      <Fila titulo="Marca y modelo" detalle={nombreSugerido(marca, modelo) || "Sin elegir"} abrir={() => ir("marca")} />
      <Fila titulo="Año" detalle={anio ? String(anio) : "Sin año"} abrir={() => ir("anio")} />
      <Fila titulo="Motor" detalle={[combustibles[combustible], motor].filter(Boolean).join(" · ")} abrir={() => ir("motor")} />
      <Fila titulo="Transmisión" detalle={transmision ? transmisionTexto(transmision) : "Sin elegir"} abrir={() => ir((generacion?.transmisiones.length ?? 0) > 1 ? "transmision" : "motor")} />
      <Fila titulo="Tracción" detalle={traccion ? tracciones[traccion] : "Sin elegir"} abrir={() => ir((generacion?.traccion.length ?? 0) > 1 ? "traccion" : "motor")} />
      {combustible !== "electrico" && <Fila titulo="Referencia de consumo"
        detalle={referenciaActual ? `${referenciaActual.version} · ${referenciaActual.mercado}` : "Sin referencia"} abrir={() => ir("consumo")} />}
      <View style={local.vistaPrevia}>{vistaColor}</View>
      <Fila titulo="Color" detalle={coloresCarro[color]} abrir={() => ir("color")} />
      <Fila titulo="Forma del carro" detalle={carroceria ? carrocerias[carroceria] : "Sin elegir · ilustración de referencia"} abrir={() => ir("forma")} />
      <Campo etiqueta="¿Cómo le dices? (opcional)" valor={apodo} cambiar={ponerApodo} maximo={40}
        ayuda="Un apodo ayuda si tienes dos carros parecidos. Si lo dejas vacío, usamos la marca y el modelo." />
      <Texto style={local.rotulo}>Foto del carro (opcional)</Texto>
      <Adjuntos editor={fotos} maximo={1} que="foto del carro" />
    </Editor>
  );
}

function Pregunta({ paso, pasos, nuevo, titulo, ayuda, atras, pie, children }: PropsWithChildren<{
  paso: Paso; pasos: Paso[]; nuevo: boolean; titulo: string; ayuda?: string; atras: () => void; pie?: ReactNode;
}>) {
  const numero = pasos.indexOf(paso) + 1;
  return (
    <Pantalla completa pie={pie}>
      <View style={local.barra}>
        <Pressable accessibilityRole="button" accessibilityLabel={nuevo ? "Atrás" : "Volver al resumen"} onPress={atras} hitSlop={8} style={local.atras}>
          <ArrowLeft color={tonos.texto} size={24} />
        </Pressable>
        {nuevo && <View role="progressbar" aria-label={`Paso ${numero} de ${pasos.length}`}
          aria-valuemin={0} aria-valuemax={pasos.length} aria-valuenow={numero} style={local.progreso}>
          <View style={[local.relleno, { width: `${(numero / pasos.length) * 100}%` }]} />
        </View>}
      </View>
      <Universo nombre="garaje" titulo={titulo} bajada={ayuda} />
      {children}
    </Pantalla>
  );
}

function PasoMarca({ paso, pasos, nuevo, atras, elegir }: { paso: Paso; pasos: Paso[]; nuevo: boolean; atras: () => void; elegir: (marca: string) => void }) {
  const router = useRouter();
  const [busqueda, buscar] = useState("");
  const [propia, escribirPropia] = useState<string | null>(null);
  const lista = leerCatalogo().buscarMarcas(busqueda);
  return (
    <Pregunta pasos={pasos} paso={paso} nuevo={nuevo} titulo="¿Qué marca es tu carro?" atras={atras}
      ayuda="La que aparece en el logo del carro."
      pie={propia !== null ? <Boton titulo="Continuar" bloqueado={!propia.trim()} alPulsar={() => elegir(propia.trim())} /> : undefined}>
      {propia === null ? <>
        <Campo etiqueta="Busca la marca" ayuda="Escribe el nombre o parte de él, por ejemplo Changan." valor={busqueda} cambiar={buscar} maximo={40} />
        {!busqueda.trim() && <Texto style={estilos.nota}>Las más comunes:</Texto>}
        {busqueda.trim() && !lista.length && <Texto style={estilos.nota}>No la encontramos en la lista.</Texto>}
        <View style={local.rejilla}>{lista.map((marca) => {
          // Insignia neutra: el color del universo no va de relleno (look adulto).
          return <Pressable key={marca} accessibilityRole="button" accessibilityLabel={marca} onPress={() => elegir(marca)} style={local.marca}>
            <View style={[local.insignia, { backgroundColor: tonos.suave }]}><Texto style={[local.rotulo, { color: tonos.secundario }]}>
              {marca.split(/[ -]/).map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
            </Texto></View>
            <View style={{ flex: 1 }}><Texto style={local.rotulo}>{marca}</Texto><Texto style={estilos.nota}>{leerCatalogo().modelosDe(marca).length} modelos</Texto></View>
          </Pressable>;
        })}</View>
        <Boton titulo="Mi marca no está en la lista" secundario alPulsar={() => escribirPropia(busqueda)} />
      </> : (
        <Campo etiqueta="Escribe la marca" ayuda="Tal como aparece en el carro." valor={propia} cambiar={escribirPropia} maximo={40} />
      )}
      <Boton titulo="Acerca de los datos" secundario alPulsar={() => router.push("/acerca-datos")} />
    </Pregunta>
  );
}

function PasoModelo({ nuevo, pasos, marca, atras, elegir }: {
  nuevo: boolean; pasos: Paso[]; marca: string; atras: () => void; elegir: (modelo: string, info: Modelo | null) => void;
}) {
  const catalogo = leerCatalogo();
  const total = catalogo.modelosDe(marca).length;
  const [busqueda, buscar] = useState("");
  const [propio, escribirPropio] = useState<string | null>(total ? null : "");
  const lista = catalogo.buscarModelos(marca, busqueda);
  return (
    <Pregunta pasos={pasos} paso="modelo" nuevo={nuevo} titulo={`¿Qué modelo de ${marca} es?`} atras={atras}
      ayuda={total ? "Busca el nombre que aparece atrás del carro." : "Escribe el nombre que aparece atrás del carro."}
      pie={propio !== null ? <Boton titulo="Continuar" bloqueado={!propio.trim()} alPulsar={() => elegir(propio.trim(), null)} /> : undefined}>
      {propio === null ? <>
        <Campo etiqueta="Busca el modelo" ayuda="Escribe el nombre o un alias que conozcas." valor={busqueda} cambiar={buscar} maximo={40} />
        {!busqueda.trim() && total > lista.length && <Texto style={estilos.nota}>Estos son los más comunes. Si no ves el tuyo, escribe su nombre arriba.</Texto>}
        {busqueda.trim() && !lista.length && <Texto style={estilos.nota}>No lo encontramos en la lista.</Texto>}
        <View>{lista.map((modelo) => <Fila key={modelo.nombre} titulo={modelo.nombre}
          detalle={modelo.alias.length ? `También: ${modelo.alias.slice(0, 2).join(", ")}` : undefined}
          abrir={() => elegir(modelo.nombre, modelo)} />)}</View>
        <Boton titulo="Mi modelo no está en la lista" secundario alPulsar={() => escribirPropio(busqueda)} />
      </> : (
        <Campo etiqueta="Escribe el modelo" ayuda={`Por ejemplo, el nombre que va después de ${marca}.`} valor={propio} cambiar={escribirPropio} maximo={40} />
      )}
    </Pregunta>
  );
}

const local = crearEstilos(() => ({
  barra: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  atras: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -10 },
  progreso: { flex: 1, height: 14, borderRadius: 7, backgroundColor: tonos.linea, overflow: "hidden" },
  relleno: { height: "100%", borderRadius: 7, backgroundColor: tonos.universos.garaje.color },
  rotulo: { fontWeight: "600" },
  motorReal: { minHeight: 64, padding: 16, borderWidth: 2, borderColor: tonos.linea, borderRadius: 18, gap: 4 },
  fuente: { minHeight: 44, justifyContent: "center" },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  vistaPrevia: { alignItems: "center", backgroundColor: tonos.suave, borderRadius: 12 },
  silueta: { width: "48%", alignItems: "center", padding: 8, borderRadius: 18, borderWidth: 2, borderColor: tonos.linea, gap: 4 },
  elegida: { borderColor: tonos.universos.garaje.tinta, backgroundColor: tonos.universos.garaje.suave },
  muestra: { flexDirection: "row", alignItems: "center", minHeight: 52, width: "48%", gap: 8, padding: 8, borderWidth: 2, borderColor: tonos.linea, borderRadius: 16 },
  pintura: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: tonos.borde },
  marca: { width: "48%", flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12 },
  insignia: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  exito: { width: 62, height: 62, borderRadius: 20, backgroundColor: tonos.verdeSuave, alignItems: "center", justifyContent: "center" },
}));
