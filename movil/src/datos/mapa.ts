// Recorridos de ejemplo de una semana en la Ciudad de Panamá (puntos lat/lon aproximados) y la geometría para animarlos.
// ponytail: son ejemplos; la app aún no guarda el trazado GPS de un viaje. Con `viajes.puntos`, esta vista dibuja los reales.
export type Punto = [lat: number, lon: number];
export type Recorrido = { dia: string; fecha: string; nombre: string; minutos: number; puntos: Punto[] };

const casa: Punto = [8.9845, -79.5265];
const oficina: Punto = [9.0075, -79.4655];
const idaOficina: Punto[] = [casa, [8.9815, -79.5205], [8.9815, -79.508], [8.9885, -79.4995], [8.9925, -79.4865], [9.0005, -79.476], [9.0035, -79.468], oficina];

export const semanaEjemplo: Recorrido[] = [
  { dia: "Lun", fecha: "7 dic 2026", nombre: "Casa → Costa del Este", minutos: 28, puntos: idaOficina },
  { dia: "Mar", fecha: "8 dic 2026", nombre: "Casa → Costa del Este", minutos: 34, puntos: idaOficina },
  { dia: "Mié", fecha: "9 dic 2026", nombre: "Casa → Albrook", minutos: 14, puntos: [casa, [8.9855, -79.533], [8.982, -79.542], [8.976, -79.5515], [8.9745, -79.556]] },
  { dia: "Jue", fecha: "10 dic 2026", nombre: "Casa → Costa del Este", minutos: 31, puntos: idaOficina },
  { dia: "Vie", fecha: "11 dic 2026", nombre: "Casa → Casco Antiguo", minutos: 19, puntos: [casa, [8.979, -79.529], [8.972, -79.533], [8.962, -79.5385], [8.9545, -79.5355], [8.953, -79.534]] },
  { dia: "Sáb", fecha: "12 dic 2026", nombre: "Casa → Calzada de Amador", minutos: 22, puntos: [casa, [8.981, -79.537], [8.966, -79.546], [8.95, -79.551], [8.939, -79.547], [8.928, -79.5425], [8.919, -79.537]] },
];

const R = 6371;
export function kmEntre([a, b]: Punto, [c, d]: Punto) {
  const rad = Math.PI / 180, x = (d - b) * rad * Math.cos(((a + c) / 2) * rad), y = (c - a) * rad;
  return Math.hypot(x, y) * R;
}
export const kmDe = (p: Punto[]) => p.slice(1).reduce((suma, punto, i) => suma + kmEntre(p[i], punto), 0);

/** La parte del recorrido hasta la fracción `t` (0 a 1) de su longitud, para dibujarlo poco a poco. */
export function hasta(puntos: Punto[], t: number): Punto[] {
  let falta = kmDe(puntos) * Math.min(1, Math.max(0, t));
  const salida: Punto[] = [puntos[0]];
  for (let i = 1; i < puntos.length; i++) {
    const tramo = kmEntre(puntos[i - 1], puntos[i]);
    if (falta >= tramo) { salida.push(puntos[i]); falta -= tramo; continue; }
    const f = tramo ? falta / tramo : 0;
    salida.push([puntos[i - 1][0] + (puntos[i][0] - puntos[i - 1][0]) * f, puntos[i - 1][1] + (puntos[i][1] - puntos[i - 1][1]) * f]);
    break;
  }
  return salida;
}

export function resumen(semana: Recorrido[]) {
  const veces = new Map<string, number>();
  for (const r of semana) veces.set(r.nombre, (veces.get(r.nombre) ?? 0) + 1);
  const [repetida, n] = [...veces].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  const km = semana.reduce((s, r) => s + kmDe(r.puntos), 0);
  const minutos = semana.reduce((s, r) => s + r.minutos, 0);
  // Costo estimado con el consumo y el precio de ejemplo (6.8 L/100 km, $1.10 el litro).
  return { viajes: semana.length, km, minutos, kmh: minutos ? km / (minutos / 60) : 0, costo: km * 0.068 * 1.1, repetida, veces: n };
}
