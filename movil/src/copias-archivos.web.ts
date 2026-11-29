import { getDocumentAsync } from "expo-document-picker";
import { openDatabaseAsync } from "expo-sqlite";
import type { RecursosCopia } from "./datos/copia";
import type { Fuente } from "./datos/copia-zip";

async function carpetaDe(ruta: string, crear = false) {
  const partes = ruta.split("/");
  let carpeta = await navigator.storage.getDirectory();
  for (const parte of partes.slice(0, -1)) carpeta = await carpeta.getDirectoryHandle(parte, { create: crear });
  return { carpeta, nombre: partes.at(-1)! };
}
const fuente = (file: Blob): Fuente => ({ tamano: file.size, leer: async (inicio, cantidad) => new Uint8Array(await file.slice(inicio, inicio + cantidad).arrayBuffer()), cerrar: () => {} });
export const recursosCopia: RecursosCopia = {
  id: () => crypto.randomUUID(),
  temporal: async () => {
    const db = await openDatabaseAsync(":memory:", { useNewConnection: true });
    return { db, cerrar: () => db.closeAsync() };
  },
  almacen: {
    abrir: async ruta => { const { carpeta, nombre } = await carpetaDe(ruta); return fuente(await (await carpeta.getFileHandle(nombre)).getFile()); },
    crear: async ruta => {
      const { carpeta, nombre } = await carpetaDe(ruta, true);
      try { await carpeta.getFileHandle(nombre); throw new Error("El archivo ya existe."); }
      catch (e) { if (!(e instanceof DOMException) || e.name !== "NotFoundError") throw e; }
      const file = await carpeta.getFileHandle(nombre, { create: true });
      const flujo = await file.createWritable();
      return { escribir: trozo => flujo.write(trozo as Uint8Array<ArrayBuffer>), cerrar: () => flujo.close(),
        abortar: async () => { await flujo.abort().catch(() => {}); await carpeta.removeEntry(nombre); },
      };
    },
    borrar: async ruta => {
      try { const { carpeta, nombre } = await carpetaDe(ruta); await carpeta.removeEntry(nombre, { recursive: true }); }
      catch (e) { if (!(e instanceof DOMException) || e.name !== "NotFoundError") throw e; }
    },
  },
};
export async function elegirCopia(): Promise<Fuente | null> {
  const resultado = await getDocumentAsync({ type: ["application/zip", "application/x-zip-compressed", "application/octet-stream"], multiple: false, base64: false });
  if (resultado.canceled) return null;
  const elegido = resultado.assets[0];
  URL.revokeObjectURL(elegido.uri);
  if (!elegido.file) throw new Error("No pudimos abrir el archivo. Elígelo de nuevo.");
  return fuente(elegido.file);
}
export async function compartirCopia(ruta: string) {
  const { carpeta, nombre } = await carpetaDe(ruta);
  const archivo = await (await carpeta.getFileHandle(nombre)).getFile();
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a"); enlace.href = url; enlace.download = nombre;
  document.body.append(enlace); enlace.click(); enlace.remove();
  // El navegador descarga desde el archivo de OPFS, sin cargar el ZIP en el heap de JavaScript.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export async function limpiarCopiaCompartida(rutaActiva?: string) {
  // shortcut: el navegador no avisa cuándo terminó de leer un ZIP; conservarlo 24 h, revisar al adoptar Save File Picker.
  const raiz = await navigator.storage.getDirectory();
  const exportadas = await raiz.getDirectoryHandle("exportadas", { create: true });
  for await (const [nombre, carpeta] of exportadas.entries()) {
    if (carpeta.kind !== "directory" || nombre === rutaActiva?.split("/")[1]) continue;
    let reciente = false;
    for await (const archivo of carpeta.values()) {
      if (archivo.kind === "file" && Date.now() - (await archivo.getFile()).lastModified < 86_400_000) reciente = true;
    }
    if (!reciente) await exportadas.removeEntry(nombre, { recursive: true });
  }
}
