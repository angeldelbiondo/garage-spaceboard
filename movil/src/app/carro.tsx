import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { ArrowLeft, Check } from "lucide-react-native";
import { useCallback, useState, type PropsWithChildren, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { borrarCarro, cantidad, combustibles, guardarCarro, leerCarro, type Carro, type Combustible } from "../datos/bitacora";
import {
  aniosPara, cilindradas, crearCatalogo, leerMotor, motorTexto, nombreSugerido, type DatosVehiculos, type Modelo,
} from "../datos/vehiculos";
import { Adjuntos, limpiarFotos, useFotos } from "../fotos-ui";
import { useGaraje } from "../garaje-contexto";
import { Campo, Editor, EstadoLectura, Fila, Opcion, Opciones, useLectura } from "../garaje-ui";
import { crearEstilos, Boton, Pantalla, Texto, estilos, tonos } from "../visual";

/*
 * Agregar un carro, una pregunta por pantalla como la incorporación de Duolingo: marca → modelo → año →
 * motor → km de hoy. Tocar una opción avanza. Editar abre un resumen y cada fila vuelve a su pregunta.
 */
let catalogo: ReturnType<typeof crearCatalogo> | undefined;
const leerCatalogo = () => (catalogo ??= crearCatalogo(require("../datos/vehiculos.json") as DatosVehiculos));

type Paso = "marca" | "modelo" | "anio" | "motor" | "km" | "resumen";
const orden: Paso[] = ["marca", "modelo", "anio", "motor", "km"];

export default function RutaCarro() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const leer = useCallback(async () => id ? leerCarro(db, id) : null, [db, id]);
  const lectura = useLectura(leer);
  if (lectura.datos === undefined) return <Pantalla completa><EstadoLectura fallo={lectura.fallo} reintentar={lectura.reintentar} /></Pantalla>;
  if (id && !lectura.datos) return <Pantalla completa>
    <Texto style={estilos.aviso}>Este carro ya no está en tu garaje.</Texto>
    <Boton titulo="Volver al garaje" alPulsar={() => router.dismissTo("/")} />
  </Pantalla>;
  return <Asistente key={id ?? "nuevo"} carro={lectura.datos ?? undefined} />;
}

function Asistente({ carro }: { carro?: Carro }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const { recargar } = useGaraje();
  const nuevo = !carro;
  const [id] = useState(() => carro?.id ?? randomUUID());
  const [paso, ir] = useState<Paso>(nuevo ? "marca" : "resumen");
  const [marca, ponerMarca] = useState(carro?.marca ?? "");
  const [modelo, ponerModelo] = useState(carro?.modelo ?? "");
  const [rango, ponerRango] = useState<Modelo | null>(null);
  const [anio, ponerAnio] = useState<number | null>(carro?.anio ?? null);
  const [combustible, ponerCombustible] = useState<Combustible>(carro?.combustible ?? "gasolina");
  const motorInicial = leerMotor(carro?.motor ?? null);
  const [litros, ponerLitros] = useState<number | null>(motorInicial.litros);
  const [turbo, ponerTurbo] = useState(motorInicial.turbo);
  const personalizado = carro && carro.apodo !== nombreSugerido(carro.marca, carro.modelo) ? carro.apodo : "";
  const [apodo, ponerApodo] = useState(personalizado);
  const [km, ponerKm] = useState("");
  const [error, ponerError] = useState("");
  const [guardando, guardar] = useState(false);
  const [listo, terminar] = useState(false);
  const fotos = useFotos(carro?.foto ? [carro.foto] : []);

  const motor = combustible === "electrico" ? null : motorTexto(litros, turbo);
  const datos = (foto: string | null): Carro => ({
    id, marca: marca.trim() || null, modelo: modelo.trim() || null, anio, motor, combustible, foto,
    apodo: apodo.trim() || nombreSugerido(marca.trim(), modelo.trim()) || carro?.apodo || "Mi carro",
  });
  const siguiente = (actual: Paso) => ir(nuevo ? orden[orden.indexOf(actual) + 1] : "resumen");
  const atras = (actual: Paso) => {
    if (!nuevo) return ir("resumen");
    if (actual === "marca") return router.back();
    ir(orden[orden.indexOf(actual) - 1]);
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
      <Texto accessibilityRole="header" style={estilos.titulo}>¡Listo!</Texto>
      <Texto style={estilos.correcto}>{datos(null).apodo} ya está en tu garaje.</Texto>
      <Texto style={estilos.bajada}>Usa Registrar para anotar su próxima carga o mantenimiento. La foto del carro la agregas desde Editar carro.</Texto>
    </Pantalla>
  );

  if (paso === "marca") return <PasoMarca paso="marca" nuevo={nuevo} atras={() => atras("marca")} elegir={(valor) => {
    if (valor !== marca) { ponerModelo(""); ponerRango(null); }
    ponerMarca(valor);
    ir("modelo");
  }} />;

  if (paso === "modelo") return <PasoModelo nuevo={nuevo} marca={marca} atras={() => (nuevo ? ir("marca") : ir("resumen"))} elegir={(valor, info) => {
    ponerModelo(valor);
    ponerRango(info);
    siguiente("modelo");
  }} />;

  if (paso === "anio") {
    const anios = aniosPara(rango);
    return (
      <Pregunta paso="anio" nuevo={nuevo} titulo={`¿De qué año es tu ${modelo || marca}?`} atras={() => atras("anio")}
        ayuda="El año del modelo. Lo dice la factura o el registro del carro."
        pie={<Boton titulo="No sé el año" secundario alPulsar={() => { ponerAnio(null); siguiente("anio"); }} />}>
        <Opciones>
          {anios.map((valor) => <Opcion key={valor} rotulo={String(valor)} activa={anio === valor}
            cambiar={() => { ponerAnio(valor); siguiente("anio"); }} />)}
        </Opciones>
      </Pregunta>
    );
  }

  if (paso === "motor") return (
    <Pregunta paso="motor" nuevo={nuevo} titulo="¿Qué motor tiene?" atras={() => atras("motor")}
      ayuda="Con esto estimamos cuánto gasta. Si no sabes el tamaño, déjalo sin marcar y lo cambias después."
      pie={<Boton titulo="Continuar" alPulsar={() => siguiente("motor")} />}>
      <Texto style={local.rotulo}>¿Qué combustible usa?</Texto>
      <Opciones>
        {(Object.keys(combustibles) as Combustible[]).map((valor) => <Opcion key={valor} rotulo={combustibles[valor]}
          activa={combustible === valor} cambiar={() => ponerCombustible(valor)} />)}
      </Opciones>
      {combustible !== "electrico" && <>
        <Texto style={local.rotulo}>¿De cuántos litros es el motor?</Texto>
        <Texto style={estilos.nota}>Suele estar escrito atrás del carro o en el manual, por ejemplo 1.5 o 2.0.</Texto>
        <Opciones>
          {cilindradas.map((valor) => <Opcion key={valor} rotulo={`${valor.toFixed(1)} L`} activa={litros === valor}
            cambiar={() => ponerLitros(litros === valor ? null : valor)} />)}
        </Opciones>
        <Opciones><Opcion rotulo="Tiene turbo" activa={turbo} cambiar={() => ponerTurbo(!turbo)} /></Opciones>
      </>}
    </Pregunta>
  );

  if (paso === "km") return (
    <Pregunta paso="km" nuevo={nuevo} titulo="¿Cuántos km marca hoy?" atras={() => atras("km")}
      ayuda="Es el número del odómetro, en el tablero detrás del volante. Con esto sabemos cuándo te toca cada mantenimiento."
      pie={<>
        <Boton titulo={guardando ? "Guardando…" : "Guardar carro"} bloqueado={guardando || !km.trim()} alPulsar={() => void guardarNuevo(true)} />
        <Boton titulo="Lo pongo después" secundario bloqueado={guardando} alPulsar={() => void guardarNuevo(false)} />
      </>}>
      <Campo etiqueta="Kilómetros en el tablero" valor={km} cambiar={ponerKm} modo="numeric" maximo={7} grande />
      {!!error && <Texto accessibilityRole="alert" style={estilos.aviso}>{error}</Texto>}
    </Pregunta>
  );

  // Resumen para editar un carro guardado.
  const sucio = marca !== (carro?.marca ?? "") || modelo !== (carro?.modelo ?? "") || anio !== (carro?.anio ?? null)
    || combustible !== carro?.combustible || motor !== (carro?.motor ?? null) || apodo !== personalizado || fotos.cambio;
  return (
    <Editor titulo="Editar carro" subtitulo={datos(null).apodo} sucio={sucio}
      guardar={async () => {
        const limpiar = await fotos.persistir((archivos) => guardarCarro(db, datos(archivos[0] ?? null), true));
        void recargar(id);
        return { titulo: "Carro actualizado", detalle: `${datos(null).apodo} quedó al día en tu garaje.`, limpiar };
      }}
      advertencia="¿Eliminar este carro con todo su historial, recordatorios y fotos? No se puede deshacer."
      borrar={async () => {
        const archivos = await borrarCarro(db, id);
        void recargar();
        return { titulo: "Carro eliminado", detalle: "El carro se quitó de tu garaje.", limpiar: () => limpiarFotos(archivos) };
      }}>
      <Fila titulo="Marca y modelo" detalle={nombreSugerido(marca, modelo) || "Sin elegir"} abrir={() => ir("marca")} />
      <Fila titulo="Año" detalle={anio ? String(anio) : "Sin año"} abrir={() => ir("anio")} />
      <Fila titulo="Motor" detalle={[combustibles[combustible], motor].filter(Boolean).join(" · ")} abrir={() => ir("motor")} />
      <Campo etiqueta="¿Cómo le dices? (opcional)" valor={apodo} cambiar={ponerApodo} maximo={40}
        ayuda="Un apodo ayuda si tienes dos carros parecidos. Si lo dejas vacío, usamos la marca y el modelo." />
      <Texto style={local.rotulo}>Foto del carro (opcional)</Texto>
      <Adjuntos editor={fotos} maximo={1} que="foto del carro" />
    </Editor>
  );
}

function Pregunta({ paso, nuevo, titulo, ayuda, atras, pie, children }: PropsWithChildren<{
  paso: Paso; nuevo: boolean; titulo: string; ayuda?: string; atras: () => void; pie?: ReactNode;
}>) {
  const numero = orden.indexOf(paso) + 1;
  return (
    <Pantalla completa pie={pie}>
      <View style={local.barra}>
        <Pressable accessibilityRole="button" accessibilityLabel={nuevo ? "Atrás" : "Volver al resumen"} onPress={atras} hitSlop={8} style={local.atras}>
          <ArrowLeft color={tonos.texto} size={24} />
        </Pressable>
        {nuevo && <View role="progressbar" aria-label={`Paso ${numero} de ${orden.length}`}
          aria-valuemin={0} aria-valuemax={orden.length} aria-valuenow={numero} style={local.progreso}>
          <View style={[local.relleno, { width: `${(numero / orden.length) * 100}%` }]} />
        </View>}
      </View>
      <Texto accessibilityRole="header" style={estilos.titulo}>{titulo}</Texto>
      {!!ayuda && <Texto style={estilos.bajada}>{ayuda}</Texto>}
      {children}
    </Pantalla>
  );
}

function PasoMarca({ paso, nuevo, atras, elegir }: { paso: Paso; nuevo: boolean; atras: () => void; elegir: (marca: string) => void }) {
  const [busqueda, buscar] = useState("");
  const [propia, escribirPropia] = useState<string | null>(null);
  const lista = leerCatalogo().buscarMarcas(busqueda);
  return (
    <Pregunta paso={paso} nuevo={nuevo} titulo="¿Qué marca es tu carro?" atras={atras}
      ayuda="La que aparece en el logo del carro."
      pie={propia !== null ? <Boton titulo="Continuar" bloqueado={!propia.trim()} alPulsar={() => elegir(propia.trim())} /> : undefined}>
      {propia === null ? <>
        <Campo etiqueta="Busca la marca" valor={busqueda} cambiar={buscar} maximo={40} />
        {!busqueda.trim() && <Texto style={estilos.nota}>Las más comunes:</Texto>}
        {busqueda.trim() && !lista.length && <Texto style={estilos.nota}>No la encontramos en la lista.</Texto>}
        <Opciones>{lista.map((marca) => <Opcion key={marca} rotulo={marca} activa={false} cambiar={() => elegir(marca)} />)}</Opciones>
        <Boton titulo="Mi marca no está en la lista" secundario alPulsar={() => escribirPropia(busqueda)} />
      </> : (
        <Campo etiqueta="Escribe la marca" ayuda="Tal como aparece en el carro." valor={propia} cambiar={escribirPropia} maximo={40} />
      )}
    </Pregunta>
  );
}

function PasoModelo({ nuevo, marca, atras, elegir }: {
  nuevo: boolean; marca: string; atras: () => void; elegir: (modelo: string, info: Modelo | null) => void;
}) {
  const catalogo = leerCatalogo();
  const total = catalogo.modelosDe(marca).length;
  const [busqueda, buscar] = useState("");
  const [propio, escribirPropio] = useState<string | null>(total ? null : "");
  const lista = catalogo.buscarModelos(marca, busqueda);
  return (
    <Pregunta paso="modelo" nuevo={nuevo} titulo={`¿Qué modelo de ${marca} es?`} atras={atras}
      ayuda={total ? "Busca el nombre que aparece atrás del carro." : "Escribe el nombre que aparece atrás del carro."}
      pie={propio !== null ? <Boton titulo="Continuar" bloqueado={!propio.trim()} alPulsar={() => elegir(propio.trim(), null)} /> : undefined}>
      {propio === null ? <>
        <Campo etiqueta="Busca el modelo" valor={busqueda} cambiar={buscar} maximo={40} />
        {!busqueda.trim() && total > lista.length && <Texto style={estilos.nota}>Escribe para buscar entre los {total} modelos de {marca}.</Texto>}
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
  relleno: { height: "100%", borderRadius: 7, backgroundColor: tonos.accion },
  rotulo: { fontWeight: "800" },
  exito: { width: 62, height: 62, borderRadius: 20, backgroundColor: tonos.verdeSuave, alignItems: "center", justifyContent: "center" },
}));
