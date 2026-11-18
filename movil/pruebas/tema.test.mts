import assert from "node:assert/strict";
import test from "node:test";
import { paletas } from "../src/tema.ts";

// Contraste WCAG 2.2: texto normal ≥ 4.5:1.
function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

test("claro y oscuro tienen los mismos tonos y todo texto se lee", () => {
  assert.deepEqual(Object.keys(paletas.oscuro).sort(), Object.keys(paletas.claro).sort());
  for (const [modo, t] of Object.entries(paletas)) {
    const pares: [string, string, string][] = [
      ["texto/fondo", t.texto, t.fondo], ["secundario/fondo", t.secundario, t.fondo], ["enlace/fondo", t.enlace, t.fondo],
      ["sobreAccion/accion", t.sobreAccion, t.accion], ["verde/fondo", t.verde, t.fondo], ["error/fondo", t.error, t.fondo],
      ["texto/suave", t.texto, t.suave], ["secundario/suave", t.secundario, t.suave],
      ["título/banner plano", t.banner.texto, t.universos.garaje.color],
      ["botón/banner", t.banner.controlTexto, t.banner.controlFondo],
    ];
    for (const [nombre, u] of Object.entries(t.universos)) {
      pares.push([`${nombre} sobre/color`, u.sobre, u.color], [`${nombre} tinta/suave`, u.tinta, u.suave],
        [`${nombre} tinta/fondo`, u.tinta, t.fondo], [`${nombre} texto/suave`, t.texto, u.suave],
        [`${nombre} secundario/suave`, t.secundario, u.suave]);
    }
    for (const [nombre, a, b] of pares) {
      assert.ok(contraste(a, b) >= 4.5, `${modo} ${nombre}: ${contraste(a, b).toFixed(2)}:1`);
    }
  }
});

test("el vidrio mantiene contraste incluso sobre los fondos extremos", () => {
  for (const [modo, t] of Object.entries(paletas)) {
    const alfa = parseInt(t.vidrio.fondo.slice(7, 9), 16) / 255;
    for (const fondo of [0, 255]) {
      const mezcla = "#" + [1, 3, 5].map((i) => Math.round(
        parseInt(t.vidrio.fondo.slice(i, i + 2), 16) * alfa + fondo * (1 - alfa)
      ).toString(16).padStart(2, "0")).join("");
      assert.ok(contraste(t.texto, mezcla) >= 4.5, `${modo}, vidrio sobre ${fondo}: ${contraste(t.texto, mezcla).toFixed(2)}:1`);
    }
  }
});

test("Ficha adulta: texto, rótulos, acciones e iconos de cada universo superan 4.5:1", () => {
  for (const [modo, t] of Object.entries(paletas)) {
    const f = t.ficha;
    const pares = [["texto", f.texto, f.fondo], ["secundario", f.secundario, f.fondo], ["rótulo", f.rotulo, f.fondo],
      ["silueta", f.silueta, f.fondo], ["botón", f.sobreAccion, f.accion], ["error", t.error, f.fondo],
      ...Object.entries(t.universos).map(([nombre, u]) => [`icono ${nombre}`, u.tinta, f.fondo])];
    for (const [nombre, a, b] of pares) {
      const valor = contraste(a, b);
      assert.ok(valor >= 4.5, `${modo} ficha ${nombre}: ${valor.toFixed(2)}:1`);
      console.log(`${modo} ficha ${nombre}: ${valor.toFixed(2)}:1`);
    }
  }
});

test("el título blanco del banner supera 4.5:1 incluso sobre una foto blanca", () => {
  for (const t of Object.values(paletas)) {
    const mezcla = "#" + [1, 3, 5].map((i) => Math.round(parseInt(t.banner.velo.slice(i, i + 2), 16) * t.banner.opacidad + 255 * (1 - t.banner.opacidad)).toString(16).padStart(2, "0")).join("");
    assert.ok(contraste(t.banner.texto, mezcla) >= 4.5);
  }
});
