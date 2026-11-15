/*
 * Colores por función, no por tono: cada nombre dice para qué se usa. Cada uno tiene versión clara y oscura
 * y la app sigue el modo del teléfono. Los colores por tipo de registro son provisionales hasta la paleta de Angel.
 */
const claro = {
  fondo: "#FFFFFF", texto: "#292929", secundario: "#626262", linea: "#E3E3E3", borde: "#777777",
  accion: "#FF9600", sobreAccion: "#292929", relieve: "#B75C00", enlace: "#984300", suave: "#FFF1DC",
  verde: "#326B19", verdeSuave: "#E9F6DF", error: "#B52A27",
  combustible: "#8A5200", odometro: "#2563C9", mantenimiento: "#0E7C69", reparacion: "#C2382B", recordatorio: "#7347D6",
};
export type Tonos = typeof claro;
const oscuro: Tonos = {
  fondo: "#141416", texto: "#F2F2F2", secundario: "#ABABAB", linea: "#2E2F33", borde: "#8C8C8C",
  accion: "#FF9F1A", sobreAccion: "#292929", relieve: "#B75C00", enlace: "#FFB45E", suave: "#3A2A14",
  verde: "#86D27A", verdeSuave: "#1C2E19", error: "#FF8178",
  combustible: "#FFC14D", odometro: "#86B4FF", mantenimiento: "#52D6B9", reparacion: "#FF8F84", recordatorio: "#BBA2FF",
};
export const paletas = { claro, oscuro };
