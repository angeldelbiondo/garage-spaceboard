/* global __dirname */
const { chromium } = require('playwright');
const { zipSync, strToU8 } = require('fflate');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const colorScheme = process.argv[3] || 'light';
const out = process.argv[2] || path.join(__dirname, '../../test-results', `fotos-ampliadas-${colorScheme}`);
const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const fotos = require('../scripts/fotos/seleccion.json').filter((fila) => fila.foto);
const nueva = fotos.find(({ marca, modelo }) => marca === 'Toyota' && modelo === 'Corolla Cross');
assert.ok(nueva, 'El lote publicado debe incluir Toyota Corolla Cross para ejecutar este recorrido');
const nombre = `${nueva.marca} ${nueva.modelo}`;
const carro = { id: 'fotos-qa', apodo: 'Foto de prueba', marca: nueva.marca, modelo: nueva.modelo,
  anio: 2023, combustible: 'gasolina', carroceria: 'suv', creado_ms: 1 };
const respaldo = zipSync({ 'datos.json': strToU8(JSON.stringify({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 6, creada: '2026-11-15T12:00:00.000Z',
  conteos: { carros: 1, registros: 0, items: 0, avisos: 0, viajes: 0, fotos: 0 },
  tablas: { carros: [carro], recordatorios: [], eventos: [], items: [], fotos: [], mensajes_ia: [], viajes: [], ajustes: [] },
})) });

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme, reducedMotion: 'reduce' });
  await page.addInitScript(() => { window.open = (url) => { window.ultimoEnlaceQA = String(url); }; });
  const b = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const foto = page.getByTestId('foto-referencia').filter({ visible: true });
  const captura = (nombre) => page.screenshot({ path: path.join(out, `${nombre}.png`) });
  const errores = [];
  page.on('pageerror', (error) => errores.push(error.message));
  async function elegir(marca, modelo) {
    await page.goto(base);
    await b('Agregar primer carro').click();
    await page.getByLabel('Busca la marca', { exact: true }).fill(marca);
    await b(marca).click();
    await page.getByLabel('Busca el modelo', { exact: true }).fill(modelo);
    await b(new RegExp(`^${modelo}(?: También|$)`)).first().click();
  }
  async function imagenDecodificada() {
    await foto.locator('img').evaluate((imagen) => imagen.decode());
    assert.ok(await foto.locator('img').evaluate((imagen) => imagen.naturalWidth > 0));
  }
  try {
    await elegir(nueva.marca, nueva.modelo);
    await imagenDecodificada();
    assert.equal(await foto.getByRole('img').count(), 0);
    await page.getByText(`Foto: ${nueva.foto.autor} · ${nueva.foto.licencia}`, { exact: true }).waitFor();
    await captura('1-alta');

    await page.route(/toyota-corolla-cross.*\.webp(?:\?|$)/, (ruta) => ruta.abort());
    await elegir(nueva.marca, nueva.modelo);
    await page.getByTestId('carro-ilustrado').filter({ visible: true }).waitFor();
    await foto.waitFor({ state: 'hidden' });
    await captura('2-recuperacion');
    await page.unrouteAll();

    await elegir('Hyundai', 'Atos');
    await page.getByTestId('carro-ilustrado').filter({ visible: true }).waitFor();
    await foto.waitFor({ state: 'hidden' });
    await captura('3-sin-foto');

    await page.goto(base);
    await b(/^Tus datos/).click();
    const chooser = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await chooser).setFiles({ name: 'fotos-v6.zip', mimeType: 'application/zip', buffer: Buffer.from(respaldo) });
    await b('Reemplazar').click();
    await page.getByText(/^Listo\. Volviste a la copia del/).waitFor();
    await b('Volver al garaje').click();
    await b(`Ver ficha de ${carro.apodo}`).click();
    await imagenDecodificada();
    await captura('4-ficha');
    await b('Créditos de la foto').click();
    await page.getByRole('heading', { name: `Foto de ${nombre}`, exact: true }).waitFor();
    await b(`Ver ficha de ${nombre}`).click();
    assert.equal(await page.evaluate(() => window.ultimoEnlaceQA), nueva.foto.ficha);
    await b(`Licencia ${nueva.foto.licencia}`).click();
    assert.equal(await page.evaluate(() => window.ultimoEnlaceQA), nueva.foto.licenciaUrl);
    await captura('5-credito');

    await page.goto(`${base}/acerca-datos`);
    for (const { marca, modelo, foto: fuente } of fotos) {
      await b(`Ver ficha de ${marca} ${modelo}`).waitFor({ state: 'attached' });
      await b(`Licencia ${fuente.licencia} de ${marca} ${modelo}`).waitFor({ state: 'attached' });
    }
    assert.deepEqual(errores, []);
    console.log(`${colorScheme}: alta y Ficha, ${fotos.length} créditos, enlaces, error de recurso y modelo sin foto OK`);
  } catch (error) {
    await captura('fallo').catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
