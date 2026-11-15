export const carrocerias = {
  sedan: "Sedán", suv: "SUV", hatchback: "Hatchback", pickup: "Pickup", coupe: "Coupé",
  convertible: "Convertible", mpv: "MPV", familiar: "Familiar",
} as const;
export type Carroceria = keyof typeof carrocerias;

export const coloresCarro = {
  blanco: "Blanco", negro: "Negro", plata: "Plata", gris: "Gris", rojo: "Rojo", azul: "Azul",
  verde: "Verde", amarillo: "Amarillo", naranja: "Naranja", vino: "Vino", beige: "Beige",
} as const;
export type ColorCarro = keyof typeof coloresCarro;
