/* global __dirname */
// Garaje y Ficha muestran el mismo km estimado y marcan «Ya toca (estimado)» cuando solo los viajes pasan la meta.
const { chromium } = require('playwright');
const { zipSync, strToU8 } = require('fflate');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const tema = process.argv[2] || 'light';
const out = path.join(__dirname, '../../test-results', `servicio-estimado-${tema}`);
fs.mkdirSync(out, { recursive: true });
const carros = [{ id: 'uno', apodo: 'Sentra servicio QA', combustible: 'gasolina', creado_ms: 1 }];
const viaje = (id, fecha, metros) => {
  const resumen = { id, nombre: `Viaje ${id.slice(-1)} QA`, fechaLocal: fecha, inicioMs: Date.parse(fecha + 'T12:00:00-05:00'),
    segundos: 1800, metros, maximaKmh: null, origen: 'manual', parcial: false, kmLitro: null, precioLitro: null,
    corteConsumo: 'registro-manual', contexto: { carroId: 'uno', apodo: 'Sentra servicio QA', combustible: 'gasolina', consumo: null, carga: null } };
  return { id, carro_id: 'uno', inicio_ms: resumen.inicioMs, resumen: JSON.stringify(resumen) };
};
// Lectura real 44,990 km el 25 dic; viajes posteriores 24 + 6 km → ≈ 45,020 km, que pasa la meta de 45,000.
const viajes = [viaje('00000000-0000-4000-8000-00000000000a', '2026-12-31', 24000), viaje('00000000-0000-4000-8000-00000000000b', '2027-01-02', 6000)];
const eventos = [{ id: 'lectura-qa', carro_id: 'uno', tipo: 'odometro', fecha: '2026-12-25', odometro_km: 44990,
  litros: null, costo_centavos: null, tanque_lleno: null, creado_ms: 1 }];
const recordatorios = [{ id: 'aceite-qa', carro_id: 'uno', titulo: 'Cambio de aceite', cada_dias: null, cada_km: 5000,
  fecha: '2026-10-01', desde_km: 40000, activo: 1, creado_ms: 1 }];
const respaldo = Buffer.from(zipSync({ 'datos.json': strToU8(JSON.stringify({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 7, creada: '2027-01-04T04:30:00.000Z',
  conteos: { carros: 1, registros: 1, items: 0, avisos: 1, viajes: 2, fotos: 0 },
  tablas: { carros, viajes, eventos, recordatorios, items: [], fotos: [], mensajes_ia: [], ajustes: [] },
})) }));

(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: tema, timezoneId: 'UTC', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2027-01-04T04:30:00Z'));
  const errores = [];
  page.on('pageerror', error => errores.push(error.message));
  const b = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const ver = value => page.getByText(value, { exact: typeof value === 'string' }).filter({ visible: true }).first().waitFor();
  try {
    await page.goto(base);
    await b(/^Tus datos/).click();
    const selector = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await selector).setFiles({ name: 'servicio.zip', mimeType: 'application/zip', buffer: respaldo });
    await b('Reemplazar').click();
    await ver(/^Listo\. Volviste a la copia del/);
    await page.goto(base);
    await page.getByRole('button', { name: /^Kilometraje actual: ≈ 45,020 km\./ }).waitFor();
    await ver('Ya toca (estimado)');
    await ver(/Con tus viajes, ya habría llegado a su meta/);
    await page.screenshot({ path: path.join(out, '01-garaje.png') });
    await page.goto(base + '/ficha?carroId=uno');
    // El prefijo va aparte (como el $ del gasto) y debe quedar en la misma línea que la cifra, a 390 y 320 px.
    await ver('Estimado con 2 viajes');
    const datos = page.getByTestId('datos-ficha');
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const [prefijo, cifra] = await datos.evaluate(raiz => ['≈', '45,020'].map(texto => {
        const nodo = [...raiz.querySelectorAll('*')].find(e => e.childElementCount === 0 && e.textContent.trim() === texto);
        if (!nodo) return [...raiz.querySelectorAll('*')].filter(e => e.childElementCount === 0).map(e => e.textContent).join('|');
        const { y, height } = nodo.getBoundingClientRect();
        return { y, height };
      }));
      assert.ok(prefijo && cifra && prefijo.y < cifra.y + cifra.height && cifra.y < prefijo.y + prefijo.height,
        `a ${width} px el ≈ y 45,020 quedan en líneas distintas: ${JSON.stringify({ prefijo, cifra })}`);
      await page.screenshot({ path: path.join(out, `02-ficha-${width}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await ver('Estimado con 2 viajes');
    await ver('Ya toca (estimado)');
    assert.deepEqual(errores, []);
    console.log(`Servicio estimado ${tema}: Garaje y Ficha coinciden en ≈ 45,020 km y «Ya toca (estimado)» OK.`);
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'error.png') });
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
