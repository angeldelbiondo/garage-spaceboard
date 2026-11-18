// Generado por scripts/vehiculos/specs.py. Datos adaptados: CC BY-SA 4.0.
import type { Especificaciones } from "./vehiculos";
const marcas: Record<string, () => Especificaciones["modelos"]> = {
  "BMW": () => require("./especificaciones/bmw.json"),
  "BYD": () => require("./especificaciones/byd.json"),
  "Changan": () => require("./especificaciones/changan.json"),
  "Chery": () => require("./especificaciones/chery.json"),
  "Chevrolet": () => require("./especificaciones/chevrolet.json"),
  "Ford": () => require("./especificaciones/ford.json"),
  "Geely": () => require("./especificaciones/geely.json"),
  "Great Wall": () => require("./especificaciones/great-wall.json"),
  "Haval": () => require("./especificaciones/haval.json"),
  "Honda": () => require("./especificaciones/honda.json"),
  "Hyundai": () => require("./especificaciones/hyundai.json"),
  "Isuzu": () => require("./especificaciones/isuzu.json"),
  "JAC": () => require("./especificaciones/jac.json"),
  "Jeep": () => require("./especificaciones/jeep.json"),
  "Jetour": () => require("./especificaciones/jetour.json"),
  "Kia": () => require("./especificaciones/kia.json"),
  "MG": () => require("./especificaciones/mg.json"),
  "Mazda": () => require("./especificaciones/mazda.json"),
  "Mercedes-Benz": () => require("./especificaciones/mercedes-benz.json"),
  "Mitsubishi": () => require("./especificaciones/mitsubishi.json"),
  "Nissan": () => require("./especificaciones/nissan.json"),
  "Subaru": () => require("./especificaciones/subaru.json"),
  "Suzuki": () => require("./especificaciones/suzuki.json"),
  "Toyota": () => require("./especificaciones/toyota.json"),
  "Volkswagen": () => require("./especificaciones/volkswagen.json"),
};
export function especificacionesDe(marca: string | null): Especificaciones {
  return { ...require("./especificaciones.json"), modelos: marca && Object.hasOwn(marcas, marca) ? marcas[marca]() : {} };
}
