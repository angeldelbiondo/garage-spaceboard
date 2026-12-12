import { useSQLiteContext } from "expo-sqlite";
import { Bell } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { abrirAjustes, estadoAvisos, notificacionesDelGaraje, ocultarTarjeta, pedirAvisos, sincronizarAvisos, tarjetaOculta,
  type EstadoAvisos } from "./avisos-telefono";
import { fechaLegible, hoyLocal } from "./datos/bitacora";
import { anticipoKm, planDeAvisos, type Notificacion } from "./datos/notificaciones";
import { Boton, Texto, crearEstilos, estilos, tonos } from "./visual";

const numero = new Intl.NumberFormat("es-PA");

/** Reprograma los avisos al abrir la app y cada vez que pasa a segundo plano (así toma lo que se registró). */
export function SincronizarAvisos() {
  const db = useSQLiteContext();
  useEffect(() => {
    const sincronizar = () => { sincronizarAvisos(db).catch(() => {}); };
    sincronizar();
    const suscripcion = AppState.addEventListener("change", (estado) => { if (estado === "background") sincronizar(); });
    return () => suscripcion.remove();
  }, [db]);
  return null;
}

/** En Recordatorios: muestra el aviso real que llegaría y, solo entonces, ofrece activar los avisos. */
export function TarjetaAvisos() {
  const db = useSQLiteContext();
  const [lectura, ponerLectura] = useState<{ estado: EstadoAvisos; oculta: boolean; vista: Notificacion | null }>();
  const [ocupado, ocupar] = useState(false);
  const [fallo, ponerFallo] = useState(false);
  useEffect(() => {
    void Promise.all([estadoAvisos(), tarjetaOculta(), notificacionesDelGaraje(db)])
      .then(([estado, oculta, lista]) => ponerLectura({ estado, oculta, vista: lista[0] ?? null }))
      .catch(() => ponerLectura({ estado: "no-disponible", oculta: true, vista: null }));
  }, [db]);
  if (!lectura || lectura.estado === "no-disponible") return null;
  const { estado, oculta, vista } = lectura;

  async function activar() {
    ocupar(true);
    ponerFallo(false);
    try {
      if (await pedirAvisos()) await sincronizarAvisos(db);
      ponerLectura({ ...lectura!, estado: await estadoAvisos() });
    } catch {
      ponerFallo(true);
    } finally { ocupar(false); }
  }

  if (estado === "activos") return <Texto style={estilos.nota} testID="avisos-activos">
    Avisos en tu teléfono activos: te avisamos a las 9:00 a. m. el día que toque.
  </Texto>;
  if (estado === "negados") return <View style={local.fila}>
    <Texto style={[estilos.nota, { flex: 1 }]}>Los avisos están apagados en los ajustes del teléfono.</Texto>
    <Boton titulo="Abrir ajustes" secundario compacto alPulsar={() => void abrirAjustes()} />
  </View>;
  if (oculta || !vista) return <Boton titulo="Activar avisos en el teléfono" secundario compacto bloqueado={ocupado} alPulsar={() => void activar()} />;

  return (
    <View style={estilos.tarjeta} testID="tarjeta-avisos">
      <Texto accessibilityRole="header" style={estilos.subtitulo}>¿Te avisamos cuando toque?</Texto>
      <Texto style={estilos.nota}>Así se vería el próximo aviso en tu teléfono:</Texto>
      <View style={local.burbuja} accessible accessibilityLabel={`Ejemplo de aviso: ${vista.titulo}. ${vista.cuerpo}`}>
        <View style={local.fila}>
          <Bell color={tonos.universos.recordatorios.tinta} size={14} />
          <Texto style={local.app}>Garage Spaceboard · {fechaLegible(hoyLocal(planDeAvisos([vista], new Set(), new Date())[0].cuando))}, 9:00 a. m.</Texto>
        </View>
        <Texto style={local.titulo}>{vista.titulo}</Texto>
        <Texto>{vista.cuerpo}</Texto>
      </View>
      <Texto style={estilos.nota}>
        Solo te avisamos cuando un recordatorio llega a su fecha o le faltan {numero.format(anticipoKm)} km o menos. Nada de publicidad.
      </Texto>
      {fallo && <Texto style={estilos.aviso} accessibilityLiveRegion="polite">No pudimos activar los avisos. Vuelve a intentar; tus recordatorios siguen aquí.</Texto>}
      <Boton titulo={ocupado ? "Activando…" : fallo ? "Volver a intentar" : "Activar avisos"} bloqueado={ocupado} alPulsar={() => void activar()} />
      <Boton titulo="Ahora no" secundario alPulsar={() => { void ocultarTarjeta(); ponerLectura({ ...lectura, oculta: true }); }} />
    </View>
  );
}

const local = crearEstilos(() => ({
  fila: { flexDirection: "row", alignItems: "center", gap: 8 },
  burbuja: { gap: 4, padding: 12, borderRadius: 16, backgroundColor: tonos.suave },
  app: { fontSize: 12, color: tonos.secundario },
  titulo: { fontWeight: "700" },
}));
