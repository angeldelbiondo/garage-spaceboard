import { Directory, File, Paths } from "expo-file-system";
import { launchImageLibraryAsync, launchCameraAsync, requestCameraPermissionsAsync, requestMediaLibraryPermissionsAsync } from "expo-image-picker";

type FotoElegida = { uri: string; extension: string };
const carpeta = new Directory(Paths.document, "garaje-fotos");
const nombreValido = /^[a-f0-9-]{36}\.(jpg|png|webp|heic|gif|avif)$/i;

export async function elegirFoto(camara = false): Promise<FotoElegida | null> {
  const permiso = camara ? await requestCameraPermissionsAsync() : await requestMediaLibraryPermissionsAsync();
  if (!permiso.granted) {
    const error = new Error(camara ? "Permite el acceso a la cámara en Ajustes para tomar una foto." : "Permite el acceso a tus fotos en Ajustes para elegir una foto del carro.");
    error.name = "PermisoFoto";
    throw error;
  }
  const resultado = await (camara ? launchCameraAsync : launchImageLibraryAsync)({ mediaTypes: ["images"], quality: 1, allowsEditing: false });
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
