import { fotosModelos } from "./fotos-modelos.ts";
import { pinturasModelos } from "./pinturas-modelos.ts";
import type { ColorCarro } from "./apariencia.ts";

/** Coincidencia exacta con el catálogo; nunca atribuir una foto a otro modelo. */
export function fotoModelo(marca: string | null | undefined, modelo: string | null | undefined) {
  return fotosModelos.find((foto) => foto.marca === marca && foto.modelo === modelo) ?? null;
}

export function tienePintura(archivo: string) {
  return pinturasModelos.includes(archivo);
}

export function imagenReferencia(archivo: string, color: ColorCarro, fallos: readonly string[] = []) {
  if (tienePintura(archivo)) {
    const variante = archivo.replace(/\.webp$/, "-" + color + ".webp");
    if (!fallos.includes(variante)) return { archivo: variante, pintada: true };
  }
  return fallos.includes(archivo) ? null : { archivo, pintada: false };
}
