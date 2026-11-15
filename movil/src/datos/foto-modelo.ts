import { fotosModelos } from "./fotos-modelos.ts";

/** Coincidencia exacta con el catálogo; nunca atribuir una foto a otro modelo. */
export function fotoModelo(marca: string | null | undefined, modelo: string | null | undefined) {
  return fotosModelos.find((foto) => foto.marca === marca && foto.modelo === modelo) ?? null;
}
