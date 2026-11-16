const nombreValido = /^[a-f0-9-]{36}\.(jpg|png|webp|heic|gif|avif)$/i;
const tipos: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic",
  "image/heif": "heic", "image/gif": "gif", "image/avif": "avif",
};

export function elegirFoto(_camara = false): Promise<{ uri: string; extension: string } | null> {
  return new Promise((resolver, rechazar) => {
    const selector = document.createElement("input");
    selector.type = "file";
    selector.accept = Object.keys(tipos).join(",");
    selector.hidden = true;
    document.body.append(selector);
    selector.addEventListener("cancel", () => { selector.remove(); resolver(null); }, { once: true });
    selector.addEventListener("change", () => {
      const foto = selector.files?.[0];
      selector.remove();
      if (!foto) { resolver(null); return; }
      const extension = tipos[foto.type];
      if (!extension || foto.size < 1 || foto.size > 25_000_000) {
        rechazar(new Error("Elige una foto compatible de hasta 25 MB."));
        return;
      }
      resolver({ uri: URL.createObjectURL(foto), extension });
    }, { once: true });
    selector.click();
  });
}

async function directorio(nombre: string) {
  if (!nombreValido.test(nombre)) throw new Error("No reconocemos el archivo de esta foto.");
  const raiz = await navigator.storage.getDirectory();
  return raiz.getDirectoryHandle("garaje-fotos", { create: true });
}

export async function guardarFoto(nombre: string, origen: string) {
  const carpeta = await directorio(nombre);
  const foto = await (await fetch(origen)).blob();
  const archivo = await carpeta.getFileHandle(nombre, { create: true });
  const flujo = await archivo.createWritable();
  try {
    await flujo.write(foto);
    await flujo.close();
  } catch (error) {
    await flujo.abort().catch(() => {});
    throw error;
  }
}

export async function abrirFoto(nombre: string) {
  const carpeta = await directorio(nombre);
  const archivo = await carpeta.getFileHandle(nombre);
  const foto = await archivo.getFile();
  const extension = nombre.split(".").pop();
  const mime = Object.keys(tipos).find((tipo) => tipos[tipo] === extension) ?? "image/jpeg";
  return URL.createObjectURL(foto.slice(0, foto.size, mime));
}

export function liberarFoto(uri: string) { URL.revokeObjectURL(uri); }

export async function borrarFoto(nombre: string) {
  const carpeta = await directorio(nombre);
  try { await carpeta.removeEntry(nombre); }
  catch (error) { if (!(error instanceof DOMException) || error.name !== "NotFoundError") throw error; }
}
