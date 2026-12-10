import assert from "node:assert/strict";
import test from "node:test";
import type { Aviso, Carro, Evento } from "../src/datos/bitacora.ts";
import { hojaDeVida } from "../src/datos/hoja-de-vida.ts";

const hoy = "2027-01-04";
const carro: Carro = {
  id: "ficticio", apodo: "Mi carro", marca: "Toyota", modelo: "Corolla", anio: 2019, motor: "1.8 L",
  combustible: "gasolina", foto: null, fotoEncuadre: null, color: "plata", carroceria: null, transmision: null, traccion: null,
  kmLitroEstimado: null, referenciaConsumoId: null,
};
const evento = (id: string, campos: Partial<Evento>): Evento => ({ id, carroId: "ficticio", tipo: "odometro", fecha: hoy, odometro: null, costo: null, titulo: null, notas: null, litros: null, lleno: null, recordatorioId: null, ...campos });
const eventos = [
  evento("lectura", { fecha: "2026-12-25", odometro: 45000 }),
  evento("aceite", { tipo: "mantenimiento", fecha: "2026-11-14", titulo: "Cambio de aceite, Filtro", odometro: 44000, costo: 5700 }),
  evento("freno", { tipo: "reparacion", fecha: "2026-06-02", titulo: "Pastillas de freno" }),
  evento("carga", { tipo: "combustible", fecha: "2026-12-20", costo: 2500, litros: 20 }),
];
const avisos: Aviso[] = [{ id: "a", carroId: "ficticio", titulo: "Cambio de aceite", cadaDias: null, cadaKm: 5000, fecha: "2026-11-14", desdeKm: 44000 }];
const recorridos = [{ fecha: "2026-12-31", metros: 24000 }, { fecha: "2027-01-02", metros: 6000 }];

test("la hoja de vida lista servicios y reparaciones con km estimado, lo próximo y una aclaración honesta", () => {
  assert.equal(hojaDeVida(carro, eventos, avisos, recorridos, hoy), [
    "Hoja de vida · Mi carro",
    "Toyota Corolla · 2019 · 1.8 L",
    "Kilometraje: ≈ 45,030 km (estimado: última lectura 45,000 km el 25 dic 2026 más 2 viajes registrados en la app)",
    "Próximo: Cambio de aceite a los 49,000 km · faltan ≈ 3,970 km (estimado)",
    "",
    "Servicios y reparaciones (2):",
    "- 14 nov 2026 · Cambio de aceite, Filtro · 44,000 km · $57.00",
    "- 2 jun 2026 · Pastillas de freno",
    "Total anotado: $57.00 (1 sin monto)",
    "",
    "Generada el 4 ene 2027 con los datos que anotó su dueño en Garage Spaceboard. No es una inspección.",
  ].join("\n"));
});

test("un carro sin registros dice qué falta en vez de mostrar ceros", () => {
  const vacio = { ...carro, marca: null, modelo: null, anio: null, motor: null };
  assert.equal(hojaDeVida(vacio, [], [], [], hoy), [
    "Hoja de vida · Mi carro",
    "Sin lectura de kilometraje",
    "",
    "Todavía no hay servicios ni reparaciones anotados.",
    "",
    "Generada el 4 ene 2027 con los datos que anotó su dueño en Garage Spaceboard. No es una inspección.",
  ].join("\n"));
});
