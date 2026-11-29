import { useState } from "react";
import { coloresCarro, type ColorCarro } from "./datos/apariencia";
import { imagenReferencia } from "./datos/foto-modelo";
import { fotosRecursos } from "./datos/fotos-recursos";
import { pinturasRecursos } from "./datos/pinturas-recursos";

export function useFotoReferencia(archivo: string | undefined, color: ColorCarro) {
  const [fallos, marcarFallos] = useState<string[]>([]);
  const imagen = archivo ? imagenReferencia(archivo, color, fallos) : null;
  if (!imagen) return null;
  return {
    archivo: imagen.archivo,
    recurso: (imagen.pintada ? pinturasRecursos : fotosRecursos)[imagen.archivo],
    rotulo: imagen.pintada ? "Pintura simulada · " + coloresCarro[color] : "Pintura original de la foto",
    alFallar: () => marcarFallos((anteriores) => anteriores.includes(imagen.archivo) ? anteriores : [...anteriores, imagen.archivo]),
  };
}
