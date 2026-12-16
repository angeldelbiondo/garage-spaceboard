/* global __dirname */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const tema = process.argv[3] || 'light';
const out = process.argv[2] || path.join(__dirname, '../../test-results', 'pinturas-' + tema);
const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const colores = ['Blanco', 'Negro', 'Plata', 'Gris', 'Rojo', 'Azul', 'Verde', 'Amarillo', 'Naranja', 'Vino', 'Beige'];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: tema, reducedMotion: 'reduce' });
  const b = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const texto = (value) => page.getByText(value, { exact: true }).filter({ visible: true });
  const imagen = page.getByTestId('foto-referencia').filter({ visible: true }).locator('img');
  const captura = (nombre) => page.screenshot({ path: path.join(out, nombre + '.png') });
  const errores = [];
  page.on('pageerror', (error) => errores.push(error.message));

  async function elegir(marca, modelo) {
    await page.goto(base + '/carro');
    await page.getByLabel('Busca la marca', { exact: true }).fill(marca);
    await b(marca).click();
    await page.getByLabel('Busca el modelo', { exact: true }).fill(modelo);
    await b(new RegExp('^' + modelo + '(?: También|$)')).first().click();
    await page.getByRole('heading', { name: '¿De qué color es tu carro?', exact: true }).waitFor();
  }

  // Metro sirve el asset con su nombre; el export estático le agrega un hash al contenido (mazda-cx-5-blanco.<hash>.webp).
  // Por eso el nombre se compara aceptando un hash opcional antes de la extensión, no el nombre exacto.
  async function confirmarFoto(archivo, rotulo) {
    await texto(rotulo).waitFor();
    const patron = new RegExp('(^|/)' + archivo.replace(/\.webp$/, '') + '(\\.[0-9a-f]+)?\\.webp(\\?|$)').source;
    await imagen.evaluate(async (img, { patron: fuente, nombre }) => {
      await img.decode();
      if (!new RegExp(fuente).test(img.currentSrc)) throw new Error('La foto visible no coincide con ' + nombre);
    }, { patron, nombre: archivo });
  }

  async function editarColor(color) {
    await b('Editar carro').click();
    await page.waitForURL((url) => url.pathname === '/carro');
    await page.getByRole('heading', { name: 'Editar carro', exact: true }).waitFor();
    await b(/^Color\b/).filter({ visible: true }).click();
    await b(color).click();
  }

  async function guardarColor() {
    await b('Continuar').click();
    await b('Guardar').click();
    await b('Listo').click();
    await page.waitForURL((url) => url.pathname === '/ficha');
  }

  try {
    await elegir('Mazda', 'CX-5');
    for (const color of colores) {
      await b(color).click();
      assert.equal(await b(color).getAttribute('aria-pressed'), 'true');
      await confirmarFoto('mazda-cx-5-' + color.toLowerCase() + '.webp', 'Pintura simulada · ' + color);
    }
    await b('Azul').click();
    await page.setViewportSize({ width: 320, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.setViewportSize({ width: 390, height: 844 });
    await captura('1-alta-azul');
    await b('Continuar').click();
    await b('No sé el año').click();
    await b('Continuar').click();
    await b('Lo pongo después').click();
    await confirmarFoto('mazda-cx-5-azul.webp', 'Pintura simulada · Azul');
    await b('Ir a mi garaje').click();
    await confirmarFoto('mazda-cx-5-azul.webp', 'Pintura simulada · Azul');
    await b('Ver ficha de Mazda CX-5').click();
    await confirmarFoto('mazda-cx-5-azul.webp', 'Pintura simulada · Azul');
    await editarColor('Blanco');
    await confirmarFoto('mazda-cx-5-blanco.webp', 'Pintura simulada · Blanco');
    await guardarColor();
    await page.reload();
    await confirmarFoto('mazda-cx-5-blanco.webp', 'Pintura simulada · Blanco');
    await captura('2-ficha-tras-recarga');

    const foto = await page.evaluate(() => {
      const lienzo = document.createElement('canvas'); lienzo.width = 320; lienzo.height = 180;
      const contexto = lienzo.getContext('2d'); contexto.fillStyle = '#921c83'; contexto.fillRect(0, 0, 320, 180);
      return lienzo.toDataURL('image/png').split(',')[1];
    });
    const selector = page.waitForEvent('filechooser');
    await b('Usar mi propia foto').click();
    await (await selector).setFiles({ name: 'foto-ficticia.png', mimeType: 'image/png', buffer: Buffer.from(foto, 'base64') });
    await b('Guardar encuadre').click();
    await b('Volver a la ficha').click();
    await page.waitForURL((url) => url.pathname === '/ficha');
    const personal = page.getByTestId('foto-banner').filter({ visible: true }).locator('img');
    await personal.evaluate((img) => img.decode());
    const capturaPersonal = await personal.screenshot();
    await editarColor('Rojo');
    await texto('Guardamos el color que elijas. Tu foto se muestra tal como la guardaste.').waitFor();
    assert.equal(await imagen.count(), 0);
    await guardarColor();
    await personal.evaluate((img) => img.decode());
    assert.deepEqual(await personal.screenshot(), capturaPersonal);
    await captura('3-foto-personal');

    // Metro no pone hash al nombre del asset y el export estático sí: la regex acepta el hash opcional.
    await page.route(/kia-rio-amarillo(?:\.[0-9a-f]+)?\.webp(?:\?|$)/, (ruta) => ruta.abort());
    await elegir('Kia', 'Rio');
    await b('Amarillo').click();
    await confirmarFoto('kia-rio.webp', 'Pintura original de la foto');
    assert.equal(await b('Amarillo').getAttribute('aria-pressed'), 'true');
    await b('Verde').click();
    await confirmarFoto('kia-rio-verde.webp', 'Pintura simulada · Verde');
    await page.unrouteAll();

    await elegir('Hyundai', 'Tucson');
    await b('Negro').click();
    await confirmarFoto('hyundai-tucson-negro.webp', 'Pintura simulada · Negro');
    await captura('4-tucson-negro');
    await elegir('Toyota', 'Corolla Cross');
    await b('Verde').click();
    await confirmarFoto('toyota-corolla-cross.webp', 'Pintura original de la foto');
    await captura('5-sin-mascara');
    assert.deepEqual(errores, []);
    console.log(tema + ': 11 pinturas, alta, Garaje, Ficha, edición y reapertura, foto personal y recuperación con original OK');
  } catch (error) {
    await captura('fallo').catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
