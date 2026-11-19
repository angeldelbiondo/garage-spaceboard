import { randomUUID } from "expo-crypto";
import { getDocumentAsync } from "expo-document-picker";
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { openDatabaseAsync } from "expo-sqlite";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import type { RecursosCopia } from "./datos/copia";
import type { Fuente } from "./datos/copia-zip";

function fuente(file: File, alCerrar?: () => void): Fuente {
  const handle = file.open(FileMode.ReadOnly);
  return { tamano: file.size,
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
    cerrar: () => { handle.close(); alCerrar?.(); },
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
  const resultado = await getDocumentAsync({ type: ["application/zip", "application/x-zip-compressed", "application/octet-stream"], copyToCacheDirectory: true, multiple: false });
  if (resultado.canceled) return null;
  const file = new File(resultado.assets[0].uri);
  return fuente(file, () => { if (file.exists) file.delete(); });
}
export async function compartirCopia(ruta: string) {
  if (!await isAvailableAsync()) throw new Error("No se pudo abrir Compartir. Vuelve a intentar.");
  // shareAsync devuelve void: iOS no distingue entre cancelar y terminar de compartir.
  await shareAsync(new File(Paths.document, ruta).uri, { mimeType: "application/zip", UTI: "public.zip-archive", dialogTitle: "Guardar una copia del garaje" });
}
export async function limpiarCopiaCompartida(ruta?: string) {
  if (ruta) await recursosCopia.almacen.borrar(ruta.slice(0, ruta.lastIndexOf("/")));
}
