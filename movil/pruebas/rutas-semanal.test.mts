import assert from "node:assert/strict";
import test from "node:test";
import { correspondeAlCarro, fechaDeViaje, fechaPanama, lunesDe, motivoSinDato, resumenSemanal } from "../src/rutas/semanal.ts";
import { sumarDias } from "../src/datos/bitacora.ts";
import type { Viaje } from "../src/rutas/datos.ts";

const contexto: Viaje["contexto"] = {
  carroId: "A", apodo: "Carro A", combustible: "gasolina",
  consumo: { tipo: "medido", desde: "2026-12-01", hasta: "2026-12-10" },
  carga: { id: "carga", fecha: "2026-12-10" },
};
const viaje: Viaje = {
  id: "d9704334-9c58-4e59-a35a-713dcabb85d9", nombre: "Viaje de prueba",
  inicioMs: Date.UTC(2027, 0, 4, 4, 59), metros: 24_000, segundos: 1800, maximaKmh: null,
  origen: "manual", parcial: false, kmLitro: 12, precioLitro: 1.1, contexto,
};

test("la semana panameña cruza año y respeta la fecha guardada sin desplazarla por zona horaria", () => {
  const domingo = fechaDeViaje(viaje); // Lunes en UTC, domingo en Panamá.
  assert.equal(domingo, "2027-01-03");
  assert.equal(lunesDe(domingo), "2026-12-28");
  assert.equal(sumarDias(lunesDe(domingo), 6), "2027-01-03");
  const medianoche = fechaPanama(Date.UTC(2027, 0, 4, 5));
  assert.equal(lunesDe(medianoche), "2027-01-04");
  assert.equal(fechaDeViaje({ ...viaje, fechaLocal: "2026-12-31" }), "2026-12-31");
  assert.ok(correspondeAlCarro(viaje, "A"));
  assert.ok(!correspondeAlCarro(viaje, "B"));
  assert.ok(correspondeAlCarro({ ...viaje, contexto: undefined }, null));
  assert.ok(correspondeAlCarro({ ...viaje, contexto: null }, undefined));
  assert.ok(!correspondeAlCarro({ ...viaje, contexto: null }, "A"));
});

test("suma solo métricas disponibles, con parciales y céntimos del cálculo individual", () => {
  const parcial: Viaje = { ...viaje, metros: 12_000, segundos: null, parcial: true,
    precioLitro: null, contexto: { ...contexto, carga: null } };
  const antiguo: Viaje = { ...viaje, metros: 3000, segundos: 600, contexto: undefined };
  const electrico: Viaje = { ...viaje, metros: 5000, segundos: 120, kmLitro: null, precioLitro: null,
    contexto: { carroId: "B", apodo: "Eléctrico", combustible: "electrico", carga: null, consumo: null } };
  const libre: Viaje = { ...viaje, metros: null, segundos: null, kmLitro: null, precioLitro: null, contexto: null };
  assert.deepEqual(resumenSemanal([viaje, parcial, antiguo, electrico, libre]), {
    viajes: 5, parciales: 1,
    metros: { suma: 44_000, viajes: 4, parciales: 1 },
    tiempo: { suma: 2520, viajes: 3, parciales: 0 },
    litros: { suma: 3, viajes: 2, parciales: 1 },
    costo: { suma: 220, viajes: 1, parciales: 0 },
  });
  assert.deepEqual(resumenSemanal([libre, antiguo, electrico]).costo, { suma: null, viajes: 0, parciales: 0 });
  const corto: Viaje = { ...viaje, metros: 4, kmLitro: 1 };
  assert.deepEqual(resumenSemanal([corto, corto]).costo, { suma: 0, viajes: 2, parciales: 0 });
});

test("Sin dato explica la causa y sugiere el carro a completar", () => {
  assert.equal(motivoSinDato([viaje], "litros"), null);
  assert.equal(motivoSinDato([viaje], "costo"), null);
  assert.equal(motivoSinDato([], "litros"), null);
  const sinCarro = motivoSinDato([{ ...viaje, contexto: null, kmLitro: null, precioLitro: null }], "litros");
  assert.equal(sinCarro?.carroId, null);
  assert.match(sinCarro!.texto, /no tienen un carro asociado/);
  const sinConsumo = { ...viaje, kmLitro: null, precioLitro: null, contexto: { ...contexto!, consumo: null, carga: null } };
  const litros = motivoSinDato([sinConsumo], "litros");
  assert.equal(litros?.carroId, "A");
  assert.match(litros!.texto, /próximos viajes/);
  assert.match(motivoSinDato([sinConsumo], "costo")!.texto, /consumo conocido/);
  const sinPrecio = { ...viaje, precioLitro: null, contexto: { ...contexto!, carga: null } };
  assert.equal(motivoSinDato([sinPrecio], "litros"), null);
  assert.match(motivoSinDato([sinPrecio], "costo")!.texto, /precio del litro/);
  const electrico = { ...viaje, kmLitro: null, precioLitro: null, contexto: { ...contexto!, combustible: "electrico" as const, consumo: null, carga: null } };
  assert.equal(motivoSinDato([electrico], "litros"), null);
  const yaMedido = new Map([["A", { kmLitro: 14, precioLitro: 1.1 }]]);
  const conDato = motivoSinDato([sinConsumo], "litros", yaMedido);
  assert.equal(conDato?.carroId, null, "si el carro ya tiene consumo, no se pide nada");
  assert.match(conDato!.texto, /Ya lo tiene/);
  assert.match(motivoSinDato([sinPrecio], "costo", yaMedido)!.texto, /Ya lo tienes/);
  assert.equal(motivoSinDato([sinConsumo], "litros", new Map([["A", { kmLitro: null, precioLitro: null }]]))?.carroId, "A");
});
