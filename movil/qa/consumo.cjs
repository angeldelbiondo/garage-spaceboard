/* global __dirname */
const { chromium } = require('playwright');
const { zipSync, strToU8 } = require('fflate');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const colorScheme = process.argv[3] || 'light';
const out = process.argv[2] || path.join(__dirname, '../../test-results', `consumo-${colorScheme}`);
const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const catalogo = require('../src/datos/consumo-referencias.json');
const referencia = catalogo.find((r) => r.marca === 'Nissan' && r.modelo === 'Sentra' && r.anio === 2024
  && /canad/i.test(r.mercado) && /CVT/i.test(r.version) && !/manual/i.test(r.version));
assert.ok(referencia, 'El catálogo debe incluir el Sentra 2024 CVT de Canadá');
fs.mkdirSync(out, { recursive: true });
const carro = { id: 'sentra-qa', apodo: 'Sentra de prueba', marca: 'Nissan', modelo: 'Sentra', anio: 2024,
  motor: '2.0L', combustible: 'gasolina', transmision: 'cvt', traccion: 'delantera', carroceria: 'sedan', creado_ms: 1 };
const otroCarro = { id: 'segundo-qa', apodo: 'Otro carro de prueba', marca: 'Toyota', modelo: 'Hilux', anio: 2020,
  motor: 'V6', combustible: 'gasolina', creado_ms: 2 };
const respaldo = zipSync({ 'datos.json': strToU8(JSON.stringify({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 6, creada: '2026-11-15T12:00:00.000Z',
  conteos: { carros: 2, registros: 0, items: 0, avisos: 0, viajes: 0, fotos: 0 },
  tablas: { carros: [carro, otroCarro], recordatorios: [], eventos: [], items: [], fotos: [], mensajes_ia: [], viajes: [], ajustes: [] },
})) });

(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme, timezoneId: 'America/Panama', reducedMotion: 'reduce' });
  page.setDefaultTimeout(30000);
  const errores = [];
  page.on('pageerror', (error) => errores.push(error.message));
  const b = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const texto = (value) => page.getByText(value, { exact: typeof value === 'string' }).filter({ visible: true });
  const captura = (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
  async function comprobarPanel() {
    await page.waitForURL((url) => url.pathname === '/panel' && url.searchParams.get('carroId') === carro.id
      && url.searchParams.get('dato') === 'consumo');
    await page.getByRole('heading', { name: 'Consumo', exact: true }).waitFor();
  }
  async function abrirConsumo() {
    await b(/^Consumo[ :]/).click();
    await comprobarPanel();
  }
  // H10: una lectura del tablero menor que otra del mismo día no se guarda sin confirmar. El aviso sale en línea y se confirma con «Sí, guardar».
  async function cerrarEditor({ lecturaMenor = false } = {}) {
    await b('Guardar').click();
    if (lecturaMenor) {
      await texto(/^Esta lectura es menor que la del .+ \(\d[\d,]* km\)\. ¿Es correcta\?$/).waitFor();
      await b('Sí, guardar').click();
    }
    await b('Listo').click();
  }
  async function registrarCarga({ km, litros, lleno, lecturaMenor = false }) {
    await b('Registrar carga').click();
    await page.getByLabel('¿Cuánto pagaste?').fill('30');
    await b(/Litros y kilometraje/).click();
    if (litros !== undefined) await page.getByLabel('¿Cuántos litros cargaste?').fill(String(litros));
    if (km !== undefined) await page.getByLabel('¿Cuántos km marcaba el tablero?').fill(String(km));
    if (lleno) await page.getByRole('switch', { name: '¿Llenaste el tanque?' }).click();
    await cerrarEditor({ lecturaMenor });
    await abrirConsumo();
  }
  try {
    await page.goto(base);
    await b(/^Tus datos/).click();
    const chooser = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await chooser).setFiles({ name: 'sentra-v6.zip', mimeType: 'application/zip', buffer: Buffer.from(respaldo) });
    await b('Reemplazar').click();
    await texto(/^Listo\. Volviste a la copia del/).waitFor();
    await b('Volver al garaje').click();
    await abrirConsumo();
    await texto('Todavía no hay un dato de consumo').waitFor();
    await captura('1-sin-referencia');

    await b('Buscar referencia por versión').click();
    await b(`${referencia.version} · ${referencia.mercado}`).click();
    await cerrarEditor();
    await comprobarPanel();
    await texto(/km\/L · Estimado de la versión$/).waitFor();
    await page.reload();
    await comprobarPanel();
    await texto(/km\/L · Estimado de la versión$/).waitFor();
    await texto(`Ciclo ${referencia.ciclo}`).waitFor();
    await b(`Ver fuente · ${referencia.fuente}`).waitFor();
    await captura('2-estimado-persistente');

    await registrarCarga({ km: 10500, litros: 30, lleno: true });
    await registrarCarga({ km: 10000, litros: 40, lleno: true, lecturaMenor: true });
    await registrarCarga({ lleno: false });
    await texto(/km\/L · Estimado de la versión$/).waitFor();
    await b(/Faltan litros/).click();
    await b(/Litros y kilometraje/).click();
    await page.getByLabel('¿Cuántos litros cargaste?').fill('20');
    await cerrarEditor();
    await abrirConsumo();
    await texto(/km\/L · Estimado de la versión$/).waitFor();
    await b(/Faltan kilómetros/).click();
    await page.getByLabel('¿Cuántos km marcaba el tablero?').fill('10200');
    await cerrarEditor({ lecturaMenor: true });
    await abrirConsumo();
    await texto('10 L/100 km').waitFor();
    await texto('10 km/L · Medido en tus cargas').waitFor();
    await captura('3-medido');

    await b('Volver al garaje').click();
    await b('Ver ficha de Sentra de prueba').click();
    await texto('2.0L').waitFor();
    await b('Editar carro').click();
    await b(/^Referencia de consumo/).click();
    await b('Quitar referencia').click();
    await cerrarEditor();
    await page.waitForURL((url) => url.pathname === '/ficha' && url.searchParams.get('carroId') === carro.id);
    await texto('2.0L').waitFor();
    await captura('4-regreso-ficha');
    await page.reload();
    await b(/^Consumo medido/).click();
    await comprobarPanel();
    await texto('10 km/L · Medido en tus cargas').waitFor();
    assert.equal(await b(/^Ver fuente/).count(), 0);
    await b('Buscar referencia por versión').waitFor();
    await b('Volver al garaje').click();

    await b(otroCarro.apodo).click();
    await b(`Ver ficha de ${otroCarro.apodo}`).click();
    await texto('V6').waitFor();
    await b('Editar carro').click();
    const apodoEditado = 'Otro carro con V6';
    await page.getByLabel('¿Cómo le dices? (opcional)').fill(apodoEditado);
    await cerrarEditor();
    await page.waitForURL((url) => url.pathname === '/ficha' && url.searchParams.get('carroId') === otroCarro.id);
    await texto(apodoEditado).waitFor();
    await texto('V6').waitFor();
    assert.deepEqual(errores, []);
    console.log(`${colorScheme}: copia v6, regreso al mismo carro, selección, recarga, cargas desordenadas, corrección, medición y retiro de referencia OK`);
  } catch (error) {
    await captura('fallo').catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
