import { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { combustibleDelViaje } from "../../rutas/combustible";
import { leerViajes, type Viaje } from "../../rutas/datos";
import { duracion, numero, TotalesSemanal } from "../../rutas/resumen";
import { correspondeAlCarro, fechaDeViaje, fechaPanama, lunesDe, type EstimacionActual, type FiltroCarro } from "../../rutas/semanal";
import { fechaLegible, hoyLocal, leerEventos, sumarDias } from "../../datos/bitacora";
import { useGaraje } from "../../garaje-contexto";
import { Opcion, Opcionales, Opciones } from "../../garaje-ui";
import { Universo, Boton, Pantalla, Texto, crearEstilos, estilos, tonos } from "../../visual";

export default function Rutas() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { carros } = useGaraje();
  const [viajes, guardarLista] = useState<Viaje[]>([]);
  const [lectura, cambiarLectura] = useState<"cargando" | "lista" | "error">("cargando");
  const [intento, reintentar] = useState(0);
  const [carroElegido, elegirCarro] = useState<FiltroCarro>();
  const [semanaElegida, elegirSemana] = useState<string>();
  const [todo, mostrarTodo] = useState(false);
  const [hoy, guardarHoy] = useState(() => fechaPanama(Date.now()));
  const [actual, guardarActual] = useState<ReadonlyMap<string, EstimacionActual>>(new Map());

  useFocusEffect(useCallback(() => {
    let visible = true;
    guardarHoy(fechaPanama(Date.now()));
    cambiarLectura("cargando");
    leerViajes(db).then(
      (lista) => {
        if (!visible) return;
        guardarLista(lista);
        cambiarLectura("lista");
      },
      () => { if (visible) cambiarLectura("error"); }
    );
    // Lo que cada carro ya tiene hoy, para no pedir un dato que ya existe.
    Promise.all(carros.map(async (carro) => [carro.id, combustibleDelViaje(carro, await leerEventos(db, carro.id), hoyLocal())] as const))
      .then((pares) => { if (visible) guardarActual(new Map(pares)); }, () => {});
    return () => { visible = false; };
  }, [db, intento, carros]));

  const fechados = useMemo(() => viajes.map(viaje => ({ viaje, fecha: fechaDeViaje(viaje) }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.viaje.inicioMs - a.viaje.inicioMs), [viajes]);
  const opcionesCarro = new Map(viajes.flatMap(viaje => viaje.contexto ? [[viaje.contexto.carroId, viaje.contexto.apodo] as const] : []));
  for (const carro of carros) opcionesCarro.set(carro.id, carro.apodo);
  const carroId = typeof carroElegido === "string" && !opcionesCarro.has(carroElegido) ? undefined : carroElegido;
  const historial = fechados.filter(({ viaje }) => correspondeAlCarro(viaje, carroId));
  const semanaActual = lunesDe(hoy);
  const lunes = semanaElegida ?? semanaActual;
  const domingo = sumarDias(lunes, 6);
  const dias = historial.filter(({ fecha }) => fecha >= lunes && fecha <= domingo);
  const ultimaFecha = historial.find(({ fecha }) => fecha <= hoy)?.fecha;
  const ultimaSemana = ultimaFecha ? lunesDe(ultimaFecha) : undefined;
  const filas = todo ? historial : dias;

  return (
    <Pantalla flotante>
      <Universo nombre="rutas" titulo="Rutas" bajada="Guarda cuánto recorriste y mira cuánto pudo costarte en combustible.">
        <Boton titulo="Registrar con GPS" alPulsar={() => router.push("/viaje?modo=gps")} />
        <Boton titulo="Ver mi semana en el mapa" secundario alPulsar={() => router.push("/mapa")} />
        <Boton titulo="Ver un ejemplo" secundario alPulsar={() => router.push("/viaje?modo=ejemplo")} />
      </Universo>
      {lectura === "cargando" && <Texto accessibilityLiveRegion="polite">Abriendo tu historial…</Texto>}
      {lectura === "error" && <>
        <Texto accessibilityRole="alert" style={estilos.aviso}>No pudimos leer tu historial.</Texto>
        <Boton titulo="Volver a intentar" alPulsar={() => reintentar(intento + 1)} secundario />
      </>}
      {lectura === "lista" && <>
        <View style={estilos.tarjeta}>
          <Texto accessibilityRole="header" style={estilos.subtitulo}>Resumen semanal</Texto>
          <View style={local.periodo}>
            <MoverSemana bloqueada={!historial.some(({ fecha }) => fecha < lunes)} cambiar={() => elegirSemana(sumarDias(lunes, -7))} />
            <View style={local.fechas}>
              <Texto accessibilityLiveRegion="polite" style={local.centrado}>{fechaLegible(lunes)} al {fechaLegible(domingo)}</Texto>
              <Texto style={[estilos.nota, local.centrado]}>Lunes a domingo · Hora de Panamá</Texto>
            </View>
            <MoverSemana siguiente bloqueada={lunes >= semanaActual} cambiar={() => elegirSemana(sumarDias(lunes, 7))} />
          </View>
          {lunes !== semanaActual && <Opcion universo="rutas" rotulo="Esta semana" activa={false} cambiar={() => elegirSemana(undefined)} />}
          {(opcionesCarro.size > 0 || viajes.some(viaje => !viaje.contexto)) && <Opcionales titulo={
            carroId === undefined ? "Carro · Todos los viajes" : carroId === null ? "Carro · Sin confirmar" : `Carro · ${opcionesCarro.get(carroId)}`
          }>
            <Opciones>
              <Opcion universo="rutas" rotulo="Todos los viajes" activa={carroId === undefined} cambiar={() => elegirCarro(undefined)} />
              {[...opcionesCarro].map(([id, apodo]) => <Opcion universo="rutas" key={id} rotulo={apodo} activa={carroId === id}
                cambiar={() => elegirCarro(id)} />)}
              {viajes.some(viaje => !viaje.contexto) && <Opcion universo="rutas" rotulo="Sin carro confirmado" activa={carroId === null}
                cambiar={() => elegirCarro(null)} />}
            </Opciones>
          </Opcionales>}
          {dias.length ? <TotalesSemanal viajes={dias.map(({ viaje }) => viaje)}
            actual={actual} anotarCarga={(id) => router.push({ pathname: "/evento", params: { carroId: id, tipo: "combustible" } })} /> : <>
            <Texto style={estilos.nota}>{viajes.length ? "No hay viajes guardados para esta semana y selección."
              : "Registra un viaje para ver aquí la distancia, el tiempo y el combustible que puedas estimar."}</Texto>
            {ultimaSemana && ultimaSemana !== lunes && <Boton titulo="Ir a la última semana con viajes" secundario
              alPulsar={() => { elegirSemana(ultimaSemana); mostrarTodo(false); }} />}
          </>}
        </View>
        {(todo || filas.length > 0) && <Texto accessibilityRole="header" style={estilos.subtitulo}>{todo ? "Historial de viajes" : "Tus viajes de la semana"}</Texto>}
        {!!historial.length && <Boton titulo={todo ? "Ver viajes de la semana" : "Ver todo el historial"} secundario
          alPulsar={() => mostrarTodo(!todo)} />}
        {filas.map(({ viaje, fecha }) => (
          <Pressable key={viaje.id} accessibilityRole="button" style={estilos.tarjeta}
            onPress={() => router.push({ pathname: "/viaje", params: { id: viaje.id } })}>
            <Texto style={estilos.subtitulo}>{viaje.nombre}</Texto>
            <Texto style={estilos.nota}>{fechaLegible(fecha)}</Texto>
            <Texto style={estilos.nota}>{viaje.contexto?.apodo ?? (viaje.contexto === undefined
              ? "Viaje anterior · Sin carro confirmado" : "Sin carro asociado")}</Texto>
            <Texto>
              {viaje.metros === null ? "Sin distancia" : numero.format(viaje.metros / 1000) + " km"} · {duracion(viaje.segundos)}
            </Texto>
            <Texto style={estilos.nota}>{viaje.origen === "gps" ? "Distancia GPS estimada" : "Registro manual"}{viaje.parcial ? " · Registro parcial" : ""}</Texto>
          </Pressable>
        ))}
      </>}
    </Pantalla>
  );
}

function MoverSemana({ siguiente, bloqueada, cambiar }: { siguiente?: boolean; bloqueada: boolean; cambiar: () => void }) {
  const Icono = siguiente ? ChevronRight : ChevronLeft;
  return <Pressable accessibilityRole="button" accessibilityLabel={siguiente ? "Semana siguiente" : "Semana anterior"}
    accessibilityState={{ disabled: bloqueada }} disabled={bloqueada} onPress={cambiar}
    style={[local.flecha, bloqueada && estilos.bloqueado]}>
    <Icono color={tonos.texto} size={22} />
  </Pressable>;
}

const local = crearEstilos(() => ({
  periodo: { flexDirection: "row", alignItems: "center", gap: 8 },
  fechas: { flex: 1, gap: 4 },
  centrado: { textAlign: "center" },
  flecha: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: tonos.borde, alignItems: "center", justifyContent: "center" },
}));
