/* global __dirname */
const { chromium } = require('playwright');
const { zipSync, unzipSync, strToU8, strFromU8 } = require('fflate');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const tema = process.argv[2] || 'light';
const out = path.join(__dirname, '../../test-results', `carga-rapida-${tema}`);
fs.mkdirSync(out, { recursive: true });
const carros = [
  { id: 'uno', apodo: 'Carro uno QA', combustible: 'gasolina', creado_ms: 1 },
  { id: 'dos', apodo: 'Carro dos QA', combustible: 'diesel', creado_ms: 2 },
  { id: 'ev', apodo: 'Carro eléctrico QA', combustible: 'electrico', creado_ms: 3 },
];
const pagoAnterior = { id: 'previa', carro_id: 'uno', tipo: 'combustible', fecha: '2026-11-11',
  costo_centavos: 2500, litros: 21.75, odometro_km: 12345, tanque_lleno: 1, creado_ms: 1 };
const eventos = [pagoAnterior, { ...pagoAnterior, id: 'futura', fecha: '2080-01-01', costo_centavos: 9450 }];
const respaldo = Buffer.from(zipSync({ 'datos.json': strToU8(JSON.stringify({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 7, creada: '2026-11-12T12:00:00.000Z',
  conteos: { carros: 3, registros: eventos.length, items: 0, avisos: 0, viajes: 0, fotos: 0 },
  tablas: { carros, eventos, recordatorios: [], items: [], fotos: [], mensajes_ia: [], viajes: [], ajustes: [] },
})) }));
fs.writeFileSync(path.join(out, 'carga-prueba.zip'), respaldo);

(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: tema,
    timezoneId: 'America/Panama', reducedMotion: 'reduce', acceptDownloads: true });
  const errores = [];
  page.on('pageerror', error => errores.push(error.message));
  const b = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const ver = text => page.getByText(text, { exact: typeof text === 'string' }).filter({ visible: true }).waitFor();
  const encabezado = name => page.getByRole('heading', { name, exact: true }).waitFor();
  const monto = page.getByLabel('¿Cuánto pagaste?');
  const atajo = 'Confirmar y guardar nueva carga';
  // Si la última carga ya es de hoy, el atajo avisa en línea y su botón lo dice.
  const repetida = 'Sí, cargué otra vez: guardar';
  const capturar = async nombre => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width);
      await page.screenshot({ path: path.join(out, `${nombre}-${width}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  let toques = 0;
  const tocar = async nombre => { await b(nombre).click(); toques++; };

  try {
    await page.goto(base);
    await b(/^Tus datos/).click();
    const selector = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await selector).setFiles({ name: 'carga-prueba.zip', mimeType: 'application/zip', buffer: respaldo });
    await b('Reemplazar').click();
    await ver(/^Listo\. Volviste a la copia del/);
    await b('Volver al garaje').click();

    await tocar('Cargar combustible');
    await encabezado('Combustible');
    assert.equal(toques, 1);
    await ver('$25.00 · 21.75 L');
    await ver('Registro anterior · 11 nov 2026');
    await ver(/Nueva carga.*Kilometraje y tanque quedan sin anotar/);
    assert.equal(await monto.inputValue(), '');
    await capturar('01-confirmar');
    await tocar(atajo);
    await encabezado('¡Registro guardado!');
    assert.equal(toques, 2);
    await b('Listo').click();
    await encabezado('Mi garaje');

    // La sugerencia se oculta al editar y el borrador se descarta sin registrar otro recibo.
    await b('Cargar combustible').click();
    await monto.fill('17.50');
    assert.equal(await b(atajo).count(), 0);
    await b('Volver').click();
    await ver('¿Salir sin guardar estos cambios?');
    await b('Salir sin guardar').click();
    await encabezado('Mi garaje');

    await b(/Carro dos QA/).click();
    await b('Cargar combustible').click();
    await encabezado('Combustible');
    assert.equal(await b(atajo).count(), 0);
    await b('Guardar').click();
    await ver('Escribe cuánto pagaste, en dólares.');
    await monto.fill('11.00');
    await capturar('02-primer-recibo');
    await b('Guardar').click();
    await encabezado('¡Registro guardado!');
    await b('Listo').click();

    await page.getByRole('tab', { name: 'Rutas', exact: true }).click();
    toques = 0;
    await tocar('Registrar');
    await tocar('Combustible en Carro dos QA');
    await encabezado('Combustible');
    assert.equal(toques, 2);
    await ver('$11.00 · Litros sin anotar');
    assert.ok(await page.getByTestId('carga-repetida').isVisible(), 'la carga de $11.00 ya es de hoy');
    await tocar(repetida);
    await encabezado('¡Registro guardado!');
    assert.equal(toques, 3);
    await b('Listo').click();
    await page.waitForURL(url => url.pathname === '/rutas');

    await page.getByRole('tab', { name: 'Garaje', exact: true }).click();
    await b(/Carro uno QA/).click();
    await b(/^Combustible.*\$25\.00/).first().click();
    await encabezado('Editar combustible');
    assert.equal(await b(atajo).count(), 0);
    assert.equal(await page.getByLabel('¿Cuántos litros cargaste?').inputValue(), '21.75');
    assert.equal(await page.getByLabel('¿Cuántos km marcaba el tablero?').inputValue(), '');
    assert.equal(await page.getByRole('switch', { name: '¿Llenaste el tanque?' }).isChecked(), false);
    await monto.fill('26.00');
    await b('Guardar').click();
    await encabezado('Cambios guardados');
    await b('Listo').click();

    await b('Cargar combustible').click();
    await ver('$26.00 · 21.75 L');
    await monto.fill('14.35');
    assert.equal(await b(atajo).count(), 0);
    await b('Guardar').click();
    await encabezado('¡Registro guardado!');
    await b('Listo').click();

    await b(/Carro dos QA/).click();
    await b('Cargar combustible').click();
    await b(repetida).evaluate(boton => { boton.click(); boton.click(); });
    await encabezado('¡Registro guardado!');
    await b('Listo').click();

    await b(/Carro eléctrico QA/).click();
    assert.equal(await b('Cargar combustible').count(), 0);
    await b('Registrar').click();
    await b('Kilometraje en Carro eléctrico QA').waitFor();
    assert.equal(await b('Combustible en Carro eléctrico QA').count(), 0);
    await b('Cerrar opciones de registro').click();
    await b(/^Tus datos/).click();
    const descarga = page.waitForEvent('download');
    await b('Guardar una copia').click();
    const destino = path.join(out, 'historial.zip');
    await (await descarga).saveAs(destino);
    const copia = JSON.parse(strFromU8(unzipSync(fs.readFileSync(destino))['datos.json']));
    const nuevas = copia.tablas.eventos.filter(e => !eventos.some(anterior => anterior.id === e.id));
    assert.equal(nuevas.length, 5, 'una directa, una corregida al ingresar, el primer recibo, una desde Registrar y una del doble disparo');
    assert.deepEqual(nuevas.filter(e => e.carro_id === 'uno').map(e => [e.costo_centavos, e.litros]), [[2600, 21.75], [1435, null]]);
    assert.deepEqual(nuevas.filter(e => e.carro_id === 'dos').map(e => [e.costo_centavos, e.litros]), [[1100, null], [1100, null], [1100, null]]);
    assert.ok(nuevas.every(e => e.fecha > pagoAnterior.fecha && e.fecha < '2080-01-01'
      && e.odometro_km === null && e.tanque_lleno === null));
    assert.deepEqual(errores, []);
    console.log(`Carga rápida ${tema}: Garaje 1 toque al formulario y 2 al guardado, Registrar 2 al formulario y 3 al guardado. Cancelar, editar, recibo mínimo, eléctrico y doble pulsación OK.`);
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'error.png') });
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
