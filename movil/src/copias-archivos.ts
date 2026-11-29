import { randomUUID } from "expo-crypto";
import { getDocumentAsync } from "expo-document-picker";
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { openDatabaseAsync } from "expo-sqlite";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { Platform } from "react-native";
import type { RecursosCopia } from "./datos/copia";
import type { Fuente } from "./datos/copia-zip";

function fuente(file: File, alCerrar?: () => void): Fuente {
  const tamano = file.size;
  const handle = file.open(FileMode.ReadOnly);
  return { tamano,
    leer: async (inicio, cantidad) => {
      handle.offset = inicio;
      const bytes = new Uint8Array(cantidad); let leidos = 0;
      while (leidos < cantidad) {
        const trozo = await handle.readBytes(cantidad - leidos);
        if (!trozo.length) break;
        bytes.set(trozo, leidos); leidos += trozo.length;
      }
      return bytes.subarray(0, leidos);
    },
    cerrar: () => { try { handle.close(); } finally { alCerrar?.(); } },
  };
}
export const recursosCopia: RecursosCopia = {
  id: randomUUID,
  temporal: async () => {
    const db = await openDatabaseAsync(":memory:", { useNewConnection: true });
    return { db, cerrar: () => db.closeAsync() };
  },
  almacen: {
    abrir: async ruta => fuente(new File(Paths.document, ruta)),
    crear: async ruta => {
      const file = new File(Paths.document, ruta);
      file.create({ intermediates: true });
      const handle = file.open(FileMode.WriteOnly);
      let cerrado = false;
      const cerrar = () => { if (!cerrado) { handle.close(); cerrado = true; } };
      return { escribir: trozo => handle.writeBytes(trozo), cerrar: async () => cerrar(),
        abortar: async () => { cerrar(); if (file.exists) file.delete(); },
      };
    },
    borrar: async ruta => {
      const file = ruta.split("/").pop()!.includes(".") ? new File(Paths.document, ruta) : new Directory(Paths.document, ruta);
      if (file.exists) file.delete();
    },
  },
};
export async function elegirCopia(): Promise<Fuente | null> {
  const android = Platform.OS === "android";
  // En Expo Go la caché de DocumentPicker en Android queda fuera de la experiencia.
  const resultado = await getDocumentAsync({ type: ["application/zip", "application/x-zip-compressed", "application/octet-stream"], copyToCacheDirectory: !android, multiple: false });
  if (resultado.canceled) return null;
  const file = new File(resultado.assets[0].uri);
  if (android) return fuente(file);
  // Solo se elimina el temporal que DocumentPicker creó dentro de esta caché.
  const carpeta = new Directory(Paths.cache, "DocumentPicker");
  const borrarTemporal = () => {
    if (file.parentDirectory.uri === carpeta.uri && file.exists) file.delete();
  };
  try { return fuente(file, borrarTemporal); }
  catch (error) { borrarTemporal(); throw error; }
}
export async function compartirCopia(ruta: string) {
  if (!await isAvailableAsync()) throw new Error("No se pudo abrir Compartir. Vuelve a intentar.");
  // shareAsync devuelve void: iOS no distingue entre cancelar y terminar de compartir.
  await shareAsync(new File(Paths.document, ruta).uri, { mimeType: "application/zip", UTI: "public.zip-archive", dialogTitle: "Guardar una copia del garaje" });
}
export async function limpiarCopiaCompartida(rutaActiva?: string) {
  // El destinatario puede empezar a leer después de que se cierra Compartir.
  const exportadas = new Directory(Paths.document, "exportadas");
  if (!exportadas.exists) return;
  const corte = Date.now() - 86_400_000;
  for (const carpeta of exportadas.list()) {
    if (!(carpeta instanceof Directory) || carpeta.name === rutaActiva?.split("/")[1]) continue;
    const archivos = carpeta.list();
    if (archivos.every(archivo => archivo instanceof File && archivo.modificationTime !== null && archivo.modificationTime < corte)) {
      carpeta.delete();
    }
  }
}
