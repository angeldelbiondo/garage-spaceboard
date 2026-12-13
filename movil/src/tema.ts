/*
 * Colores por función, no por tono. Cada uno tiene versión clara y oscura y la app sigue el modo del teléfono.
 *
 * Lenguaje de color (Angel, 15 de noviembre de 2026): cada universo de la app tiene su color para saber dónde
 * estás, sin arcoíris. Base neutra; las acciones globales (Registrar, botones principales) en grafito; el color
 * del universo identifica. Los tipos de registro usan el color de su universo: combustible y kilometraje son de
 * Rutas, mantenimiento y reparación del Garaje, el recordatorio de Recordatorios.
 *   color  relleno del encabezado del universo    sobre  texto encima del relleno
 *   suave  fondo teñido (tarjetas, iconos)        tinta  texto o icono del universo sobre fondo o suave
 */
type Universo = { color: string; sobre: string; suave: string; tinta: string };
type Universos = Record<"garaje" | "rutas" | "recordatorios" | "ia", Universo>;

// Pintura de las ilustraciones, sin texto superpuesto. Los rótulos usan texto/fondo.
const pinturas = { blanco: "#F5F6FA", negro: "#343A48", plata: "#B9C5D4", gris: "#69788D", rojo: "#EB565D", azul: "#4D87ED", verde: "#4DAB87", amarillo: "#F4CF53", naranja: "#F29949", vino: "#963F64", beige: "#D5BE9C" };
const dibujo = { contorno: "#263B54", vidrio: "#BEE8F3", brillo: "#FFFFFF", llanta: "#273348", rin: "#DCE6F2", luz: "#FFF3B5", trasera: "#E94E62", sombra: "#142F50" };

const universosClaro: Universos = {
  garaje: { color: "#2F62D6", sobre: "#FFFFFF", suave: "#E4ECFC", tinta: "#2554C0" },
  rutas: { color: "#167F55", sobre: "#FFFFFF", suave: "#DDF3E9", tinta: "#11704A" },
  recordatorios: { color: "#F5B700", sobre: "#1F1F22", suave: "#FFF3C9", tinta: "#7A5800" },
  ia: { color: "#B42A80", sobre: "#FFFFFF", suave: "#FBE4F2", tinta: "#A1246F" },
};
const universosOscuro: Universos = {
  garaje: { color: "#294FA8", sobre: "#FFFFFF", suave: "#1C2740", tinta: "#9DBBFF" },
  rutas: { color: "#4FD39B", sobre: "#0B1A14", suave: "#15302A", tinta: "#6EE0AE" },
  recordatorios: { color: "#FFCB3D", sobre: "#1F1F22", suave: "#3A300F", tinta: "#FFD666" },
  ia: { color: "#F07CC4", sobre: "#1F0B17", suave: "#3A1A2F", tinta: "#F59BD2" },
};

const banner = { texto: "#FFFFFF", velo: "#121212", opacidad: 0.8, controlFondo: "#FFFFFF", controlTexto: "#1F1F22" };
const claro = {
  banner,
  ficha: { fondo: "#FAFAFA", texto: "#202124", secundario: "#626469", rotulo: "#626469", linea: "#DDDEE0",
    accion: "#292B2F", sobreAccion: "#FFFFFF", silueta: "#626469", sombra: "#000000" },
  fondo: "#FAFAFA", texto: "#202124", secundario: "#626469", linea: "#DDDEE0", borde: "#77777C",
  accion: "#292B2F", sobreAccion: "#FFFFFF", relieve: "#000000", enlace: "#202124", suave: "#EFEFF0",
  /** Superficie elevada (menús sobre el velo): blanca en claro, gris en oscuro para separarse del fondo. */
  superficie: "#FFFFFF",
  verde: "#2E6B1A", verdeSuave: "#E6F4DD", error: "#B52A27",
  velo: "rgba(18, 18, 18, 0.68)", sombra: "rgba(0, 0, 0, 0.16)",
  vidrio: { fondo: "#FFFFFF99", borde: "#FFFFFF99" },
  combustible: universosClaro.rutas.tinta, odometro: universosClaro.rutas.tinta,
  mantenimiento: universosClaro.garaje.tinta, reparacion: universosClaro.garaje.tinta,
  recordatorio: universosClaro.recordatorios.tinta,
  universos: universosClaro,
  pinturas, dibujo,
  escena: { cielo: "#D8E9FF", fondo: "#EDF4FF", piso: "#C9DDFA", linea: "#A7C5EF" },
};
export type Tonos = typeof claro;
const oscuro: Tonos = {
  banner,
  ficha: { fondo: "#101112", texto: "#F1F2F3", secundario: "#A3A6AC", rotulo: "#A3A6AC", linea: "#303236",
    accion: "#F1F2F3", sobreAccion: "#101112", silueta: "#A3A6AC", sombra: "#000000" },
  fondo: "#101112", texto: "#F1F2F3", secundario: "#A3A6AC", linea: "#303236", borde: "#8C8C91",
  accion: "#F1F2F3", sobreAccion: "#101112", relieve: "#8A8A8F", enlace: "#F1F2F3", suave: "#1C1D20",
  superficie: "#232427",
  verde: "#86D27A", verdeSuave: "#1C2E19", error: "#FF8178",
  velo: "rgba(18, 18, 18, 0.68)", sombra: "rgba(0, 0, 0, 0.32)",
  vidrio: { fondo: "#141416B3", borde: "#FFFFFF33" },
  combustible: universosOscuro.rutas.tinta, odometro: universosOscuro.rutas.tinta,
  mantenimiento: universosOscuro.garaje.tinta, reparacion: universosOscuro.garaje.tinta,
  recordatorio: universosOscuro.recordatorios.tinta,
  universos: universosOscuro,
  pinturas, dibujo,
  escena: { cielo: "#182C4C", fondo: "#1C2740", piso: "#243C5C", linea: "#395676" },
};
export const paletas = { claro, oscuro };
export type NombreUniverso = keyof Universos;
export const universoDe = {
  combustible: "rutas", odometro: "rutas", mantenimiento: "garaje", reparacion: "garaje", recordatorio: "recordatorios",
  falla: "garaje", nota: "garaje",
} as const satisfies Record<string, NombreUniverso>;
