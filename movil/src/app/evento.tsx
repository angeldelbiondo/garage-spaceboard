import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Switch, View } from "react-native";
import {
  borrarEvento, cantidad, centavos, guardarEvento, hoyLocal, leerAvisos, leerEvento,
  tiposEvento, totalItems, type Aviso, type Carro, type DetalleEvento, type TipoEvento,
} from "../datos/bitacora";
import { Adjuntos, limpiarFotos, useFotos } from "../fotos-ui";
import { useGaraje } from "../garaje-contexto";
import { Campo, Editor, EstadoLectura, Fecha, Opcion, Opcionales, useLectura } from "../garaje-ui";
import { Boton, Pantalla, Texto, estilos, tonos } from "../visual";

const moneda = new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD" });
const dineroTexto = (costo: number | null | undefined) => costo == null ? "" : (costo / 100).toFixed(2);

export default function RutaEvento() {
  const { id, carroId, tipo } = useLocalSearchParams<{ id?: string; carroId: string; tipo?: TipoEvento }>();
  const db = useSQLiteContext();
  const { carros, cargando, fallo, recargar } = useGaraje();
  const carro = carros.find((item) => item.id === carroId);
  const leer = useCallback(async () => {
    const evento = id ? await leerEvento(db, id, carroId) : null;
    const avisos = evento?.tipo === "mantenimiento" || tipo === "mantenimiento" ? await leerAvisos(db, carroId) : [];
    return { evento, avisos };
  }, [carroId, db, id, tipo]);
  const lectura = useLectura(leer);
  if (cargando || fallo || !lectura.datos) return <Pantalla completa>
    <EstadoLectura fallo={fallo || lectura.fallo} reintentar={fallo ? () => void recargar() : lectura.reintentar} />
  </Pantalla>;

  const { evento, avisos } = lectura.datos;
  const categoria = evento?.tipo ?? tipo;
  if (!carro || (id && !evento) || !categoria || !Object.hasOwn(tiposEvento, categoria)) return <Pantalla completa>
    <Texto style={estilos.aviso}>Este registro ya no está en tu garaje.</Texto>
  </Pantalla>;

  return <FormularioEvento key={id ?? `${carroId}-${categoria}`} carro={carro} tipo={categoria} evento={evento} avisos={avisos} />;
}

type Trabajo = { clave: string; descripcion: string; costo: string };

function FormularioEvento({ carro, tipo, evento, avisos }: {
  carro: Carro; tipo: TipoEvento; evento: DetalleEvento | null; avisos: Aviso[];
}) {
  const db = useSQLiteContext();
  const [id] = useState(() => evento?.id ?? randomUUID());
  const [fechaInicial] = useState(() => evento?.fecha ?? hoyLocal());
  const [fecha, cambiarFecha] = useState(fechaInicial);
  const [titulo, cambiarTitulo] = useState(evento?.titulo ?? "");
  const [notas, cambiarNotas] = useState(evento?.notas ?? "");
  const [odometro, cambiarOdometro] = useState(evento?.odometro?.toString() ?? "");
  const [litros, cambiarLitros] = useState(evento?.litros?.toString() ?? "");
  const [lleno, cambiarLleno] = useState(evento?.lleno ?? null);
  const [recordatorioId, cambiarAviso] = useState(evento?.recordatorioId ?? null);
  const [trabajos, cambiarTrabajos] = useState<Trabajo[]>(() => (evento?.items ?? []).map((item, i) => ({
    clave: String(i), descripcion: item.descripcion, costo: dineroTexto(item.costo),
  })));
  const [costoInicial] = useState(() => evento?.costo === totalItems(evento?.items ?? []) && evento?.items.length
    ? "" : dineroTexto(evento?.costo));
  const [costo, cambiarCosto] = useState(costoInicial);
  const [tocados, tocar] = useState(false);
  const fotos = useFotos(evento?.fotos ?? []);
  const esTaller = tipo === "mantenimiento" || tipo === "reparacion";
  const esCombustible = tipo === "combustible";
  const pideTitulo = tipo === "falla" || tipo === "nota";
  const items = trabajos.map((trabajo) => ({ descripcion: trabajo.descripcion, costo: centavos(trabajo.costo) }));
  const calculado = totalItems(items);

  function actualizarTrabajo(clave: string, campo: "descripcion" | "costo", valor: string) {
    tocar(true);
    cambiarTrabajos((lista) => lista.map((item) => item.clave === clave ? { ...item, [campo]: valor } : item));
  }

  return (
    <Editor titulo={evento ? `Editar: ${tiposEvento[tipo]}` : tiposEvento[tipo]} subtitulo={carro.apodo} sucio={tocados || fotos.cambio}
      guardar={async () => {
        const limpiar = await fotos.persistir((archivos) => guardarEvento(db, {
          id, carroId: carro.id, fecha, tipo, titulo: titulo.trim() || null, notas: notas.trim() || null,
          odometro: cantidad(odometro), costo: centavos(costo), litros: cantidad(litros, 3), lleno, recordatorioId, items, fotos: archivos,
        }, Boolean(evento)));
        return { titulo: evento ? "Cambios guardados" : "¡Registro guardado!",
          detalle: `Lo encuentras en la línea de tiempo de ${carro.apodo}.`, limpiar };
      }}
      advertencia="¿Eliminar este registro y las fotos que adjuntaste?"
      borrar={evento ? async () => {
        const archivos = await borrarEvento(db, evento.id, carro.id);
        return { titulo: "Registro eliminado", detalle: `La línea de tiempo de ${carro.apodo} está actualizada.`, limpiar: () => limpiarFotos(archivos) };
      } : undefined}>
      <Fecha valor={fecha} cambiar={(valor) => { cambiarFecha(valor); tocar(true); }} />
      {(tipo === "odometro" || esTaller) && <Campo etiqueta="Odómetro en km" valor={odometro} modo="numeric"
        cambiar={(valor) => { cambiarOdometro(valor); tocar(true); }} />}
      {esCombustible && <Campo etiqueta="Monto en dólares" valor={costo} modo="decimal"
        cambiar={(valor) => { cambiarCosto(valor); tocar(true); }} />}
      {(esTaller || pideTitulo) && <Campo etiqueta={pideTitulo ? "¿Qué pasó?" : "Título del servicio (opcional)"} valor={titulo}
        cambiar={(valor) => { cambiarTitulo(valor); tocar(true); }} />}
      {esTaller && <>
        <Texto accessibilityRole="header" style={estilos.subtitulo}>Trabajos y piezas</Texto>
        {trabajos.map((trabajo, i) => <View key={trabajo.clave} style={estilos.tarjeta}>
          <Campo etiqueta={`Trabajo o pieza ${i + 1}`} valor={trabajo.descripcion}
            cambiar={(valor) => actualizarTrabajo(trabajo.clave, "descripcion", valor)} />
          <Campo etiqueta={`Costo del ítem ${i + 1} en dólares`} modo="decimal" valor={trabajo.costo}
            cambiar={(valor) => actualizarTrabajo(trabajo.clave, "costo", valor)} />
          <Boton titulo={`Quitar ítem ${i + 1}`} secundario alPulsar={() => {
            cambiarTrabajos((lista) => lista.filter((item) => item.clave !== trabajo.clave)); tocar(true);
          }} />
        </View>)}
        <Boton titulo="Agregar trabajo o pieza" secundario alPulsar={() => {
          cambiarTrabajos((lista) => [...lista, { clave: randomUUID(), descripcion: "", costo: "" }]); tocar(true);
        }} />
        {calculado !== null && Number.isFinite(calculado) && <Texto style={estilos.nota}>Suma de los ítems: {moneda.format(calculado / 100)}</Texto>}
      </>}
      {tipo === "mantenimiento" && avisos.length > 0 && <>
        <Texto style={estilos.subtitulo}>¿Cumple un recordatorio?</Texto>
        {avisos.map((aviso) => <Opcion key={aviso.id} rotulo={aviso.titulo} activa={recordatorioId === aviso.id}
          cambiar={() => { cambiarAviso(recordatorioId === aviso.id ? null : aviso.id); tocar(true); }} />)}
      </>}
      <Opcionales abierto={Boolean(evento)}>
        {!esTaller && tipo !== "odometro" && <Campo etiqueta="Odómetro en km" modo="numeric" valor={odometro}
          cambiar={(valor) => { cambiarOdometro(valor); tocar(true); }} />}
        {!esCombustible && <Campo etiqueta="Costo total en dólares" modo="decimal" valor={costo}
          cambiar={(valor) => { cambiarCosto(valor); tocar(true); }} />}
        {esTaller && <Texto style={estilos.nota}>Déjalo vacío para usar la suma de trabajos y piezas.</Texto>}
        {esCombustible && <>
          <Campo etiqueta="Litros cargados" modo="decimal" valor={litros}
            cambiar={(valor) => { cambiarLitros(valor); tocar(true); }} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
            <Texto>Tanque lleno</Texto>
            <Switch accessibilityLabel="Tanque lleno" value={lleno === 1} trackColor={{ true: tonos.enlace }}
              onValueChange={(valor) => { cambiarLleno(valor ? 1 : null); tocar(true); }} />
          </View>
        </>}
        <Campo etiqueta="Notas" valor={notas} cambiar={(valor) => { cambiarNotas(valor); tocar(true); }} maximo={500} />
        <Adjuntos editor={fotos} />
      </Opcionales>
    </Editor>
  );
}
