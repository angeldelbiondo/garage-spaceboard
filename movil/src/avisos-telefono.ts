import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import type { SQLiteDatabase } from "expo-sqlite";
import Storage from "expo-sqlite/kv-store";
import { Linking, Platform } from "react-native";
import { hoyLocal, leerAvisos, leerCarros, leerEventos } from "./datos/bitacora";
import { notificacionesDelCarro, planDeAvisos, type Notificacion } from "./datos/notificaciones";
import { kmEstimado } from "./datos/panel";
import { leerViajesDelCarro } from "./rutas/datos";
import { recorridosDe } from "./rutas/semanal";

export type EstadoAvisos = "activos" | "sin-pedir" | "negados" | "no-disponible";

const canal = "recordatorios";
const claveEnviados = "avisos-enviados";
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

export async function notificacionesDelGaraje(db: SQLiteDatabase): Promise<Notificacion[]> {
  const hoy = hoyLocal();
  const porCarro = await Promise.all((await leerCarros(db)).map(async (carro) => {
    const [eventos, viajes, avisos] = await Promise.all([leerEventos(db, carro.id), leerViajesDelCarro(db, carro.id), leerAvisos(db, carro.id)]);
    return notificacionesDelCarro(carro, avisos, eventos, hoy, kmEstimado(eventos, recorridosDe(viajes)));
  }));
  return porCarro.flat().sort((a, b) => a.dia.localeCompare(b.dia) || a.id.localeCompare(b.id));
}

/** Deja programados los avisos que tienen un hecho detrás y quita los que ya no lo tienen. Cada hecho se avisa una sola vez. */
export async function sincronizarAvisos(db: SQLiteDatabase) {
  if (await estadoAvisos() !== "activos") return;
  await crearCanal();
  const deseadas = await notificacionesDelGaraje(db);
  const ids = new Set(deseadas.map((n) => n.id));
  for (const programada of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!ids.has(programada.identifier)) await Notifications.cancelScheduledNotificationAsync(programada.identifier);
  }
  const enviados = new Set<string>(JSON.parse((await Storage.getItem(claveEnviados)) ?? "[]"));
  for (const aviso of planDeAvisos(deseadas, enviados, new Date())) {
    await Notifications.scheduleNotificationAsync({
      identifier: aviso.id,
      content: { title: aviso.titulo, body: aviso.cuerpo },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: aviso.cuando, channelId: canalListo ? canal : undefined },
    });
    enviados.add(aviso.id);
  }
  // ponytail: la lista crece un id por aviso enviado; recortarla si algún día llega a miles.
  await Storage.setItem(claveEnviados, JSON.stringify([...enviados]));
}
