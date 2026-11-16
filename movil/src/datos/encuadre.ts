export type Encuadre = { escala: number; x: number; y: number };
export const encuadreInicial: Encuadre = { escala: 1, x: 0, y: 0 };

export function limitarEncuadre(valor: Encuadre): Encuadre {
  "worklet";
  const escala = Number.isFinite(valor.escala) ? Math.max(1, Math.min(4, valor.escala)) : 1;
  const acotar = (n: number) => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0;
  return { escala, x: escala === 1 ? 0 : acotar(valor.x), y: escala === 1 ? 0 : acotar(valor.y) };
}

export function leerEncuadre(json: string | null): Encuadre {
  try { return limitarEncuadre(JSON.parse(json ?? "null") ?? encuadreInicial); }
  catch { return encuadreInicial; }
}

/** Dimensiones cover y recorrido máximo por eje: la foto nunca deja un borde vacío. */
export function geometriaFoto(ancho: number, alto: number, proporcion: number, escala: number) {
  "worklet";
  const w = Math.max(ancho, alto * proporcion) * escala;
  const h = Math.max(alto, ancho / proporcion) * escala;
  return { ancho: w, alto: h, x: (w - ancho) / 2, y: (h - alto) / 2 };
}
