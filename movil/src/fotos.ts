import { Directory, File, Paths } from "expo-file-system";
import { launchImageLibraryAsync } from "expo-image-picker";

type FotoElegida = { uri: string; extension: string };
const carpeta = new Directory(Paths.document, "garaje-fotos");
const nombreValido = /^[a-f0-9-]{36}\.(jpg|png|webp|heic|gif|avif)$/i;

export async function elegirFoto(): Promise<FotoElegida | null> {
  const resultado = await launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
  const seleccion = resultado.assets?.[0];
  if (!seleccion) return null;
  const ext = (seleccion.mimeType?.split("/")[1] ?? seleccion.fileName?.split(".").pop() ?? "jpg").toLowerCase();
  const extension = ext === "jpeg" ? "jpg" : ext === "heif" ? "heic" : ext;
  if (!/^(jpg|png|webp|heic|gif|avif)$/.test(extension)) throw new Error("Elige una foto JPG, PNG, HEIC o WebP.");
  return { uri: seleccion.uri, extension };
}

function archivoLocal(nombre: string) {
  if (!nombreValido.test(nombre)) throw new Error("No reconocemos el archivo de esta foto.");
  return new File(carpeta, nombre);
}

export async function guardarFoto(nombre: string, origen: string) {
  const fuente = new File(origen);
  if (!fuente.exists || fuente.size < 1) throw new Error("La foto no está disponible. Elígela de nuevo.");
  if (fuente.size > 25_000_000) throw new Error("Elige una foto de hasta 25 MB.");
  carpeta.create({ idempotent: true, intermediates: true });
  const destino = archivoLocal(nombre);
  if (destino.exists) destino.delete();
  await fuente.copy(destino);
}

export async function abrirFoto(nombre: string) {
  const archivo = archivoLocal(nombre);
  if (!archivo.exists) throw new Error("La foto no está en el teléfono.");
  return archivo.uri;
}

export function liberarFoto(_uri: string) {}

export async function borrarFoto(nombre: string) {
  const archivo = archivoLocal(nombre);
  if (archivo.exists) archivo.delete();
}
