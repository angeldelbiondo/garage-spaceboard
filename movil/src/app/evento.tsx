import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { CircleAlert, X } from "lucide-react-native";
import { Pressable, Switch, TextInput, View } from "react-native";
import {
  borrarEvento, cantidad, cantidadSegura, centavos, centavosSeguros, claveTrabajo, dinero, fechaLegible, guardarEvento, hoyLocal, leerAvisos, leerEvento,
  leerEventos, leerUltimaCarga, MENSAJE_MONTO, montoValido, preciosAnteriores, resumirTrabajos,
  sumarDias, tiposEvento, totalItems, totalTrasQuitar, type Aviso, type Carro, type DetalleEvento, type Evento, type TipoEvento,
} from "../datos/bitacora";
import { decidirGuardado, revisarLectura, type RevisionLectura } from "../datos/panel";
import { Adjuntos, limpiarFotos, useFotos } from "../fotos-ui";
import { useGaraje } from "../garaje-contexto";
import { Campo, Cuando, Editor, EstadoLectura, Opcion, Opciones, Opcionales, useLectura } from "../garaje-ui";
import { crearEstilos, Boton, Pantalla, Texto, estilos, tonos, universoDe } from "../visual";

const dineroTexto = (costo: number | null | undefined) => costo == null ? "" : (costo / 100).toFixed(2);
type UltimaCarga = NonNullable<Awaited<ReturnType<typeof leerUltimaCarga>>>;

const numero = new Intl.NumberFormat("es-PA");
/** Aviso de una lectura del tablero que no cuadra con otra. Las fechas van con año: «5 dic 2026». */
const textoLectura = (revision: NonNullable<RevisionLectura>, km: number) => {
  if (revision.tipo === "baja") return `Esta lectura es menor que la del ${fechaLegible(revision.anterior.fecha)} (${numero.format(revision.anterior.km)} km). ¿Es correcta?`;
  if (revision.tipo === "posterior") return `Esta lectura es mayor que la del ${fechaLegible(revision.siguiente.fecha)} (${numero.format(revision.siguiente.km)} km). ¿Es correcta?`;
  return `Esta lectura sube ${numero.format(km - revision.anterior.km)} km en ${revision.dias === 1 ? "1 día" : `${revision.dias} días`}. ¿Es correcta?`;
};

/*
 * Cada tipo pregunta solo lo que tiene sentido para él. Regla: si alguien sin contexto lee un campo,
 * debe entender qué escribir y para qué sirve. El kilometraje no lleva costo ni notas; la carga de
 * combustible no lleva notas ni fotos; el mantenimiento se titula con sus trabajos.
 */
const explicacion: Record<TipoEvento, string> = {
  mantenimiento: "Lo que le haces al carro para cuidarlo: aceite, filtros, llantas.",
  reparacion: "Algo que se dañó y se arregló.",
  combustible: "Con el monto basta para guardarla.",
  odometro: "Una lectura del tablero para mantener al día tus recordatorios por km.",
  falla: "Algo raro que notaste. Te sirve para contárselo al mecánico.",
  nota: "Cualquier dato del carro que quieras guardar.",
};
const trabajosComunes = [
  "Cambio de aceite", "Filtro de aceite", "Filtro de aire", "Filtro de cabina", "Rotación de llantas",
  "Alineación y balanceo", "Pastillas de freno", "Bujías", "Batería", "Refrigerante",
];

export default function RutaEvento() {
  const { id, carroId, tipo, avisoId, origen } = useLocalSearchParams<{ id?: string; carroId: string; tipo?: TipoEvento; avisoId?: string; origen?: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const { carros, cargando, fallo, recargar } = useGaraje();
  const carro = carros.find((item) => item.id === carroId);
  const combustible = carro?.combustible;
  const leer = useCallback(async () => {
    const evento = id ? await leerEvento(db, id, carroId) : null;
    const avisos = evento?.tipo === "mantenimiento" || tipo === "mantenimiento" ? await leerAvisos(db, carroId) : [];
    const ultimaCarga = !id && tipo === "combustible" && combustible && combustible !== "electrico" ? await leerUltimaCarga(db, carroId) : null;
    const eventos = await leerEventos(db, carroId);
    return { evento, avisos, ultimaCarga, eventos };
  }, [carroId, combustible, db, id, tipo]);
  const lectura = useLectura(leer);
  if (cargando || fallo || !lectura.datos) return <Pantalla completa>
    <EstadoLectura fallo={fallo || lectura.fallo} reintentar={fallo ? () => void recargar() : lectura.reintentar} />
  </Pantalla>;

  const { evento, avisos, ultimaCarga, eventos } = lectura.datos;
  const categoria = evento?.tipo ?? tipo;
  const destino: Href = origen === "/rutas" || origen === "/recordatorios" || origen === "/ia" ? origen
    : origen === "/ficha" ? { pathname: "/ficha", params: { carroId } } : "/";
  if (!id && categoria === "combustible" && carro?.combustible === "electrico") return <Pantalla completa>
    <Texto style={estilos.nota}>Este carro es eléctrico. Puedes anotar su kilometraje desde Registrar.</Texto>
    <Boton titulo="Volver" secundario alPulsar={() => router.dismissTo(destino)} />
  </Pantalla>;
  if (!carro || (id && !evento) || !categoria || !Object.hasOwn(tiposEvento, categoria)) return <Pantalla completa>
    <Texto style={estilos.aviso}>Este registro ya no está en tu garaje.</Texto>
    <Boton titulo="Volver al garaje" alPulsar={() => router.dismissTo("/")} />
  </Pantalla>;

  return <FormularioEvento key={id ?? `${carroId}-${categoria}`} carro={carro} tipo={categoria} evento={evento} eventos={eventos} avisos={avisos}
    avisoId={avisoId} ultimaCarga={ultimaCarga} destino={destino} />;
}

type Trabajo = { clave: string; descripcion: string; costo: string; propio: boolean };

function FormularioEvento({ carro, tipo, evento, eventos, avisos, avisoId, ultimaCarga, destino }: {
  carro: Carro; tipo: TipoEvento; evento: DetalleEvento | null; eventos: Evento[]; avisos: Aviso[]; avisoId?: string; ultimaCarga: UltimaCarga | null;
  destino: Href;
}) {
  const db = useSQLiteContext();
  const { celebrar } = useGaraje();
  const [id] = useState(() => evento?.id ?? randomUUID());
  const [fecha, cambiarFecha] = useState(() => evento?.fecha ?? hoyLocal());
  const [titulo, cambiarTitulo] = useState(evento?.titulo ?? "");
  const [notas, cambiarNotas] = useState(evento?.notas ?? "");
  const [odometro, cambiarOdometro] = useState(evento?.odometro?.toString() ?? "");
  const [litros, cambiarLitros] = useState(evento?.litros?.toString() ?? "");
  const [lleno, cambiarLleno] = useState(evento?.lleno ?? null);
  const [recordatorioId, cambiarAviso] = useState(evento?.recordatorioId ?? avisos.find((a) => a.id === avisoId)?.id ?? null);
  const [trabajos, cambiarTrabajos] = useState<Trabajo[]>(() => (evento?.items ?? []).map((item, i) => ({
    clave: String(i), descripcion: item.descripcion, costo: dineroTexto(item.costo), propio: true,
  })));
  const [costoInicial] = useState(() => evento?.items.length === 1 ? dineroTexto(evento.costo)
    : evento?.costo === totalItems(evento?.items ?? []) && evento?.items.length ? "" : dineroTexto(evento?.costo));
  const [costo, cambiarCosto] = useState(costoInicial);
  // Se enciende al quitar un trabajo si el total era otro valor escrito a mano; se apaga al editar el total.
  const [totalAjustado, ponerTotalAjustado] = useState(false);
  const [tocados, tocar] = useState(false);
  // Clave («km|fecha») de la lectura que ya se advirtió al guardar; si cambia el km o la fecha, el aviso deja de aplicar.
  const [lecturaEnRevision, ponerLecturaEnRevision] = useState<string | null>(null);
  const [diaAtajo, cambiarDiaAtajo] = useState<"hoy" | "ayer">("hoy");
  const fotos = useFotos(evento?.fotos ?? []);
  const esTaller = tipo === "mantenimiento" || tipo === "reparacion";
  const leerPrecios = useCallback(() => preciosAnteriores(db, carro.id, evento?.id ?? null), [db, carro.id, evento?.id]);
  const precios = useLectura(leerPrecios).datos;
  // Con un solo trabajo, su costo es el total: una sola casilla de dinero.
  // Si un registro viejo guardó un costo distinto para ese trabajo, se muestran las dos para no perder el dato.
  const itemViejo = evento?.items.length === 1 ? evento.items[0] : null;
  const unSolo = esTaller && trabajos.length === 1 && !(itemViejo && itemViejo.costo !== null && itemViejo.costo !== evento?.costo);
  // Un monto que no es válido (p. ej. «45.678») no se guarda ni se suma: se avisa y se bloquea el guardado.
  const costosOk = montoValido(costo, 2) && (unSolo || trabajos.every((trabajo) => montoValido(trabajo.costo, 2)));
  const items = trabajos.map((trabajo) => ({ descripcion: trabajo.descripcion, costo: unSolo ? centavosSeguros(costo) : centavosSeguros(trabajo.costo) }));
  const calculado = totalItems(items);
  const totalEscrito = centavosSeguros(costo);
  // El total del servicio anterior se dice una sola vez: en la primera fila que lo trae, no en cada una.
  const completoUnaVez = (indice: number, anterior: { fecha: string; costo: number; total: number | null }) => {
    if (anterior.total === null || anterior.total === anterior.costo) return "";
    const primera = trabajos.findIndex((t) => {
      const otro = precios?.get(claveTrabajo(t.descripcion));
      return otro?.fecha === anterior.fecha && otro.total === anterior.total;
    });
    return primera === indice ? ` (servicio completo: ${dinero(anterior.total)})` : "";
  };
  const con = <T,>(cambio: (valor: T) => void) => (valor: T) => { cambio(valor); tocar(true); };
  const cambiarTotal = con((valor: string) => { cambiarCosto(valor); ponerTotalAjustado(false); });
  const confirmacion = (limpiar?: () => Promise<void>) => {
    celebrar(carro.id);
    return { titulo: evento ? "Cambios guardados" : "¡Registro guardado!",
      detalle: `Lo encuentras en la línea de tiempo de ${carro.apodo}.`, limpiar };
  };
  const sugerencia = !tocados && !fotos.cambio ? ultimaCarga : null;
  const hoy = hoyLocal();
  const fechaAtajo = diaAtajo === "hoy" ? hoy : sumarDias(hoy, -1);
  // ponytail: solo compara con la última carga; si hubo dos cargas distintas ese día, la otra no se mira.
  const repetida = sugerencia !== null && sugerencia.fecha === fechaAtajo;
  // Una lectura de km que baja o sube demasiado no se guarda sin confirmar: el aviso va en línea, en el atajo, como la carga repetida.
  const kmNuevo = cantidadSegura(odometro);
  const revision = kmNuevo === null ? null : revisarLectura(eventos, kmNuevo, fecha, evento?.id);
  const avisoLectura = revision && kmNuevo !== null && lecturaEnRevision === `${odometro}|${fecha}` ? textoLectura(revision, kmNuevo) : null;
  const cambiarKm = con((valor: string) => { cambiarOdometro(valor); ponerLecturaEnRevision(null); });

  function actualizarTrabajo(clave: string, campo: "descripcion" | "costo", valor: string) {
    tocar(true);
    cambiarTrabajos((lista) => lista.map((item) => item.clave === clave ? { ...item, [campo]: valor } : item));
  }
  const agregarTrabajo = (descripcion: string, propio: boolean) => {
    cambiarTrabajos((lista) => [...lista, { clave: randomUUID(), descripcion, costo: "", propio }]);
    tocar(true);
  };

  const km = <Campo etiqueta={tipo === "odometro" ? "¿Cuántos km marca el tablero?" : "¿Cuántos km marcaba el tablero?"}
    ayuda={tipo === "odometro" ? "Es el número del odómetro, detrás del volante."
      : tipo === "mantenimiento" ? "Con esto calculamos cuándo te toca el próximo."
      : "Lo ves en el odómetro, detrás del volante."}
    valor={odometro} modo="numeric" maximo={7} grande={tipo === "odometro"} cambiar={cambiarKm} />;
  const fotosCampo = (que: string) => <Adjuntos editor={fotos} que={que} />;

  // Con `revisada` en false, una lectura sospechosa no se guarda: el aviso queda en línea hasta que la persona confirme.
  const guardarRegistro = async (revisada: boolean) => {
    if (!costosOk) throw new Error(MENSAJE_MONTO);
    if (!montoValido(odometro)) throw new Error("Escribe los km que marca el tablero, solo con números.");
    if (!montoValido(litros, 3)) throw new Error("Escribe una cantidad válida de litros.");
    if (decidirGuardado(revision, revisada) === "revisar") {
      ponerLecturaEnRevision(`${odometro}|${fecha}`);
      return null;
    }
    const limpiar = await fotos.persistir((archivos) => guardarEvento(db, {
      id, carroId: carro.id, fecha, tipo, notas: notas.trim() || null,
      titulo: tipo === "mantenimiento" ? resumirTrabajos(items) : titulo.trim() || null,
      odometro: cantidad(odometro), costo: centavos(costo), litros: cantidad(litros, 3), lleno, recordatorioId, items, fotos: archivos,
    }, Boolean(evento)));
    return confirmacion(limpiar);
  };

  return (
    <Editor universo={universoDe[tipo]} titulo={evento ? `Editar ${tiposEvento[tipo].toLowerCase()}` : tiposEvento[tipo]} subtitulo={`${carro.apodo}. ${explicacion[tipo]}`}
      sucio={tocados || fotos.cambio} destino={destino}
      atajo={sugerencia ? {
        titulo: repetida ? "Sí, cargué otra vez: guardar" : "Confirmar y guardar nueva carga",
        detalle: <>
          <Texto style={estilos.subtitulo}>{repetida ? "¿Cargaste otra vez?" : "¿Coincide con tu última carga?"}</Texto>
          <Texto style={estilos.nota}>Registro anterior · {fechaLegible(sugerencia.fecha)}</Texto>
          <Texto>{dinero(sugerencia.costo)} · {sugerencia.litros === null ? "Litros sin anotar" : `${sugerencia.litros} L`}</Texto>
          <Texto style={local.rotulo}>¿Cuándo fue la nueva carga?</Texto>
          <Opciones>
            <Opcion universo={universoDe[tipo]} rotulo="Hoy" activa={diaAtajo === "hoy"} cambiar={() => cambiarDiaAtajo("hoy")} />
            <Opcion universo={universoDe[tipo]} rotulo="Ayer" activa={diaAtajo === "ayer"} cambiar={() => cambiarDiaAtajo("ayer")} />
          </Opciones>
          {repetida
            ? <View style={local.repetida} testID="carga-repetida">
                <CircleAlert color={tonos.universos.recordatorios.tinta} size={20} />
                <Texto style={local.repetidaTexto} accessibilityLiveRegion="polite">
                  Esta carga ya está anotada {diaAtajo === "hoy" ? "hoy" : "ayer"}. Guárdala solo si cargaste otra vez.
                </Texto>
              </View>
            : <Texto style={estilos.nota}>Nueva carga · {fechaLegible(fechaAtajo)}. Kilometraje y tanque quedan sin anotar.</Texto>}
        </>,
        guardar: async () => {
          if (hoyLocal() !== hoy) throw new Error("Cambió el día. Revisa la fecha antes de guardar la nueva carga.");
          await guardarEvento(db, { id, carroId: carro.id, fecha: fechaAtajo, tipo: "combustible", costo: sugerencia.costo, litros: sugerencia.litros,
            odometro: null, lleno: null, titulo: null, notas: null, recordatorioId: null, fotos: [], items: [] });
          return confirmacion();
        },
      } : avisoLectura ? {
        titulo: "Sí, guardar",
        detalle: <View style={local.repetida} testID="lectura-por-revisar">
          <CircleAlert color={tonos.universos.recordatorios.tinta} size={20} />
          <Texto style={local.repetidaTexto} accessibilityLiveRegion="polite">{avisoLectura}</Texto>
        </View>,
        guardar: () => guardarRegistro(true),
      } : undefined}
      guardar={() => guardarRegistro(false)}
      advertencia="¿Eliminar este registro y sus fotos? No se puede deshacer."
      borrar={evento ? async () => {
        const archivos = await borrarEvento(db, evento.id, carro.id);
        return { titulo: "Registro eliminado", detalle: `La línea de tiempo de ${carro.apodo} está actualizada.`, limpiar: () => limpiarFotos(archivos) };
      } : undefined}>

      {tipo === "odometro" && <>
        {km}
        <Cuando etiqueta="¿Cuándo lo viste?" valor={fecha} cambiar={con(cambiarFecha)} />
      </>}

      {tipo === "combustible" && <>
        {sugerencia && <Texto style={estilos.subtitulo}>Registrar con otros datos</Texto>}
        <Campo etiqueta="¿Cuánto pagaste?" ayuda="En dólares." valor={costo} modo="decimal" grande cambiar={con(cambiarCosto)} />
        <Cuando etiqueta="¿Cuándo cargaste?" valor={fecha} cambiar={con(cambiarFecha)} />
        <Opcionales titulo="Litros y kilometraje, para calcular tu consumo" abierto={Boolean(evento?.litros || evento?.lleno || evento?.odometro != null)}>
          <Campo etiqueta="¿Cuántos litros cargaste?" ayuda="Lo dice la bomba o el recibo. Usa punto para los decimales, por ejemplo 32.5."
            valor={litros} modo="decimal" cambiar={con(cambiarLitros)} />
          <View style={local.fila}>
            <View style={{ flex: 1, gap: 4 }}>
              <Texto style={local.rotulo}>¿Llenaste el tanque?</Texto>
              <Texto style={estilos.nota}>Con los km de dos llenos y los litros de cada carga entre ambos, calculamos tu consumo.</Texto>
            </View>
            <Switch accessibilityLabel="¿Llenaste el tanque?" value={lleno === 1} trackColor={{ true: tonos.universos[universoDe[tipo]].tinta }}
              onValueChange={(valor) => { cambiarLleno(valor ? 1 : null); tocar(true); }} />
          </View>
          {km}
        </Opcionales>
      </>}

      {tipo === "reparacion" && <Campo etiqueta="¿Qué se reparó?" ayuda="Por ejemplo: brazos del amortiguador delantero."
        valor={titulo} cambiar={con(cambiarTitulo)} />}

      {esTaller && <>
        <Texto accessibilityRole="header" style={estilos.subtitulo}>
          {tipo === "mantenimiento" ? "¿Qué le hicieron?" : "Piezas o trabajos (opcional)"}
        </Texto>
        {tipo === "mantenimiento" && <>
          <Texto style={estilos.nota}>Toca lo que le hicieron. Si no está, agrega otro trabajo.</Texto>
          <Opciones>
            {trabajosComunes.filter((nombre) => !trabajos.some((t) => t.descripcion === nombre)).map((nombre) =>
              <Opcion key={nombre} rotulo={`+ ${nombre}`} activa={false} cambiar={() => agregarTrabajo(nombre, false)} />)}
          </Opciones>
        </>}
        {trabajos.length > 0 && !unSolo && <Texto style={estilos.nota}>Costo de cada uno en dólares, si lo sabes.</Texto>}
        {trabajos.map((trabajo, indice) => {
          const nombre = trabajo.descripcion || (tipo === "mantenimiento" ? "este trabajo" : "esta pieza");
          const anterior = esTaller ? precios?.get(claveTrabajo(trabajo.descripcion)) : undefined;
          return <View key={trabajo.clave} style={local.trabajo}>
            <View style={{ flex: 1 }}>
              {trabajo.propio
                ? <TextInput accessibilityLabel={tipo === "mantenimiento" ? "¿Qué trabajo?" : "¿Qué pieza o trabajo?"}
                  accessibilityHint="Escribe el nombre" value={trabajo.descripcion} maxLength={80}
                  onChangeText={(valor) => actualizarTrabajo(trabajo.clave, "descripcion", valor)}
                  style={[estilos.texto, local.entrada]} />
                : <Texto style={local.rotulo}>{trabajo.descripcion}</Texto>}
              {anterior && <Texto style={estilos.nota}>La última vez: {dinero(anterior.costo)} el {fechaLegible(anterior.fecha)}{completoUnaVez(indice, anterior)}</Texto>}
            </View>
            {!unSolo && (
              <View style={local.monto}>
                <Texto style={estilos.nota}>$</Texto>
                <TextInput accessibilityLabel={`Costo de ${nombre} en dólares (opcional)`} value={trabajo.costo} inputMode="decimal"
                  maxLength={9} onChangeText={(valor) => actualizarTrabajo(trabajo.clave, "costo", valor)}
                  style={[estilos.texto, { flex: 1, minHeight: 44 }]} />
              </View>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${nombre}`} hitSlop={6} style={local.quitar}
              onPress={() => {
                const restantes = trabajos.filter((item) => item.clave !== trabajo.clave);
                const ajuste = totalTrasQuitar(costo, trabajos, restantes);
                cambiarCosto(ajuste.total); ponerTotalAjustado(ajuste.ajustado); cambiarTrabajos(restantes); tocar(true);
              }}>
              <X color={tonos.secundario} size={20} />
            </Pressable>
          </View>;
        })}
        {!unSolo && (costosOk
          ? calculado !== null && <Texto style={local.rotulo}>Suma de los trabajos: {dinero(calculado)}</Texto>
          : <Texto style={local.rotulo}>{MENSAJE_MONTO}</Texto>)}
        <Boton titulo={tipo === "mantenimiento" ? "Agregar otro trabajo" : "Agregar pieza o trabajo"} secundario
          alPulsar={() => agregarTrabajo("", true)} />
        <Cuando etiqueta="¿Cuándo fue?" valor={fecha} cambiar={con(cambiarFecha)} />
        {km}
        <Campo etiqueta={unSolo ? "¿Cuánto pagaste?" : "¿Cuánto pagaste en total?"} modo="decimal" valor={costo} cambiar={cambiarTotal}
          ayuda={!montoValido(costo, 2) ? MENSAJE_MONTO
            : unSolo ? (totalAjustado ? `Ajustamos el total a ${dinero(centavosSeguros(costo) ?? 0)}, el monto del trabajo que queda.` : "En dólares, si lo sabes.")
            : calculado === null ? "En dólares, si lo sabes."
            : totalEscrito === null ? `Si lo dejas vacío, usamos la suma de arriba: ${dinero(calculado)}.`
            : totalEscrito === calculado ? "Coincide con la suma de los trabajos."
            : `No coincide con la suma de los trabajos (${dinero(calculado)}). Guardamos el total que escribiste.`} />
      </>}

      {tipo === "mantenimiento" && avisos.length > 0 && <>
        <Texto style={local.rotulo}>¿Este servicio cumple un recordatorio?</Texto>
        <Texto style={estilos.nota}>Lo marcamos como hecho y calculamos el próximo.</Texto>
        <Opciones>
          {avisos.map((aviso) => <Opcion key={aviso.id} rotulo={aviso.titulo} activa={recordatorioId === aviso.id}
            cambiar={() => { cambiarAviso(recordatorioId === aviso.id ? null : aviso.id); tocar(true); }} />)}
        </Opciones>
      </>}

      {tipo === "mantenimiento" && <Opcionales titulo="Comentario y fotos del recibo" abierto={Boolean(evento?.notas || evento?.fotos.length)}>
        <Campo etiqueta="¿Algo que quieras recordar de este servicio?" maximo={500} valor={notas} cambiar={con(cambiarNotas)}
          ayuda="Por ejemplo: el mecánico recomendó cambiar las pastillas pronto." />
        {fotosCampo("foto del recibo o del trabajo")}
      </Opcionales>}

      {tipo === "reparacion" && <Opcionales titulo="Síntoma, comentario y fotos" abierto={Boolean(evento?.notas || evento?.fotos.length)}>
        <Campo etiqueta="¿Qué síntoma tenía o qué dijo el mecánico?" maximo={500} valor={notas} cambiar={con(cambiarNotas)}
          ayuda="Te sirve si la falla vuelve." />
        {fotosCampo("foto del recibo o de la pieza")}
      </Opcionales>}

      {tipo === "falla" && <>
        <Campo etiqueta="¿Qué le pasa al carro?" ayuda="Por ejemplo: suena algo al frenar o se prendió una luz en el tablero."
          valor={titulo} cambiar={con(cambiarTitulo)} />
        <Cuando etiqueta="¿Desde cuándo pasa?" valor={fecha} cambiar={con(cambiarFecha)} />
        <Opcionales titulo="Kilometraje, detalles y fotos" abierto={Boolean(evento?.notas || evento?.odometro || evento?.fotos.length)}>
          {km}
          <Campo etiqueta="¿Cuándo pasa y qué se siente?" ayuda="Por ejemplo: solo en frío o al girar a la derecha." maximo={500}
            valor={notas} cambiar={con(cambiarNotas)} />
          {fotosCampo("foto de la luz o del daño")}
        </Opcionales>
      </>}

      {tipo === "nota" && <>
        <Campo etiqueta="¿Qué quieres anotar?" ayuda="Por ejemplo: compré llantas nuevas o renové la placa." valor={titulo} cambiar={con(cambiarTitulo)} />
        <Cuando etiqueta="¿De cuándo es?" valor={fecha} cambiar={con(cambiarFecha)} />
        <Opcionales titulo="Detalle y fotos" abierto={Boolean(evento?.notas || evento?.fotos.length)}>
          <Campo etiqueta="Detalle" maximo={500} valor={notas} cambiar={con(cambiarNotas)} />
          {fotosCampo("foto")}
        </Opcionales>
      </>}
    </Editor>
  );
}

const local = crearEstilos(() => ({
  rotulo: { fontWeight: "600" },
  repetida: { flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 12, borderRadius: 12, backgroundColor: tonos.universos.recordatorios.suave },
  repetidaTexto: { flex: 1, fontWeight: "600", color: tonos.texto },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  trabajo: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: tonos.linea },
  entrada: { minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: tonos.borde, paddingHorizontal: 10 },
  monto: { width: 104, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 10, borderWidth: 1, borderColor: tonos.borde, paddingHorizontal: 10 },
  quitar: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
}));
