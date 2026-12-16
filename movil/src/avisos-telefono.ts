import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import type { SQLiteDatabase } from "expo-sqlite";
import Storage from "expo-sqlite/kv-store";
import { Linking, Platform } from "react-native";
import { hoyLocal, leerAvisos, leerCarros, leerEventos } from "./datos/bitacora";
import { ejecutarSincronizacion, migrarEnviados, notificacionesDelCarro, type Notificacion, type OperacionesAvisos, type Programado } from "./datos/notificaciones";
import { kmEstimado } from "./datos/panel";
import { enSerie } from "./datos/serie";
import { leerViajesDelCarro } from "./rutas/datos";
import { recorridosDe } from "./rutas/semanal";

export type EstadoAvisos = "activos" | "sin-pedir" | "negados" | "no-disponible";

const canal = "recordatorios";
const claveProgramados = "avisos-programados";
const claveEnviados = "avisos-enviados"; // formato viejo (solo ids): se lee una vez para migrar.
const claveAhoraNo = "avisos-ahora-no";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function estadoAvisos(): Promise<EstadoAvisos> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  return granted ? "activos" : canAskAgain ? "sin-pedir" : "negados";
}

let canalListo = false;
/** Canal propio de Android («Recordatorios del carro»). Si el sistema lo rechaza, los avisos usan el canal por defecto. */
async function crearCanal() {
  if (Platform.OS !== "android" || canalListo) return;
  try {
    await Notifications.setNotificationChannelAsync(canal, { name: "Recordatorios del carro", importance: AndroidImportance.DEFAULT });
    canalListo = true;
  } catch {
    // ponytail: Expo Go 58 en el emulador Android 16 rechazó el canal con un NullPointerException nativo; revisarlo en el dev build.
  }
}

/** Pide el permiso del sistema. En Android 13+ conviene que el canal exista antes de pedirlo. */
export async function pedirAvisos() {
  await crearCanal();
  return (await Notifications.requestPermissionsAsync()).granted;
}

export const abrirAjustes = () => Linking.openSettings();
export const tarjetaOculta = async () => (await Storage.getItem(claveAhoraNo)) !== null;
export const ocultarTarjeta = () => Storage.setItem(claveAhoraNo, hoyLocal());

export async function notificacionesDelGaraje(db: SQLiteDatabase, ahora = new Date()): Promise<Notificacion[]> {
  const porCarro = await Promise.all((await leerCarros(db)).map(async (carro) => {
    const [eventos, viajes, avisos] = await Promise.all([leerEventos(db, carro.id), leerViajesDelCarro(db, carro.id), leerAvisos(db, carro.id)]);
    return notificacionesDelCarro(carro, avisos, eventos, ahora, kmEstimado(eventos, recorridosDe(viajes), hoyLocal(ahora)));
  }));
  return porCarro.flat().sort((a, b) => a.dia.localeCompare(b.dia) || a.id.localeCompare(b.id));
}

/** Deja programados los avisos que tienen un hecho detrás y quita los que ya no lo tienen. Cada hecho se avisa una sola vez. */
async function sincronizarAhora(vigente: () => boolean, db: SQLiteDatabase) {
  if (await estadoAvisos() !== "activos") return;
  await crearCanal();
  // Un solo instante para todo el cálculo: horario, día del texto y registro salen de la misma lectura del reloj.
  const ahora = new Date();
  const deseadas = await notificacionesDelGaraje(db, ahora);
  await ejecutarSincronizacion(operacionesDelTelefono(ahora), deseadas, ahora, vigente);
}

/** Lo que expo y el almacén de la app hacen por la sincronización. La lógica vive en src/datos/notificaciones.ts. */
function operacionesDelTelefono(ahora: Date): OperacionesAvisos {
  return {
    pendientes: async () => new Set((await Notifications.getAllScheduledNotificationsAsync()).map((p) => p.identifier)),
    cancelar: async (id) => {
      await Notifications.cancelScheduledNotificationAsync(id);
    },
    programar: async (aviso) => {
      await Notifications.scheduleNotificationAsync({
        identifier: aviso.id,
        content: { title: aviso.titulo, body: aviso.cuerpo },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: aviso.cuando, channelId: canalListo ? canal : undefined },
      });
    },
    leerRegistro: () => leerRegistro(ahora),
    guardarRegistro: (registro) => Storage.setItem(claveProgramados, JSON.stringify([...registro])),
  };
}

/** Una sincronización a la vez: si llega otra mientras corre, espera su turno para no pisar el registro. */
export const sincronizarAvisos = enSerie(sincronizarAhora);

/** Registro de lo programado. Si todavía no existe, migra el formato viejo (solo ids). */
async function leerRegistro(ahora: Date): Promise<Map<string, Programado>> {
  const actual = await Storage.getItem(claveProgramados);
  if (actual !== null) return new Map(JSON.parse(actual));
  return migrarEnviados(JSON.parse((await Storage.getItem(claveEnviados)) ?? "[]"), ahora);
}
