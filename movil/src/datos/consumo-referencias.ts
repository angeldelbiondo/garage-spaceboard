import type { Carro, Combustible } from "./bitacora.ts";
import datos from "./consumo-referencias.json" with { type: "json" };

export type ReferenciaConsumo = {
  id: string;
  marca: string;
  modelo: string;
  anio: number;
  combustible: Exclude<Combustible, "electrico">;
  version: string;
  mercado: string;
  litrosCienKm: number;
  ciclo: string;
  fuente: string;
  url: string;
  motor?: string;
  cilindrada?: number;
  transmision?: string;
  traccion?: Carro["traccion"];
  carroceria?: Carro["carroceria"];
};

export const referenciasConsumo = datos as readonly ReferenciaConsumo[];
