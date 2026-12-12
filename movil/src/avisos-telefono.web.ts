import type { SQLiteDatabase } from "expo-sqlite";
import type { Notificacion } from "./datos/notificaciones";

export type EstadoAvisos = "activos" | "sin-pedir" | "negados" | "no-disponible";

// En web no hay avisos locales: expo-notifications no programa en el navegador.
export const estadoAvisos = async (): Promise<EstadoAvisos> => "no-disponible";
export const pedirAvisos = async () => false;
export const abrirAjustes = async () => {};
export const tarjetaOculta = async () => true;
export const ocultarTarjeta = async () => {};
export const notificacionesDelGaraje = async (db: SQLiteDatabase): Promise<Notificacion[]> => (void db, []);
export const sincronizarAvisos = async (db: SQLiteDatabase) => void db;
