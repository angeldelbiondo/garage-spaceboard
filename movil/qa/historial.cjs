/* global __dirname, window */
// Tu historial trabaja para ti: precio anterior al anotar un trabajo, hoja de vida para compartir y km estimado en Recordatorios.
const { chromium } = require('playwright');
const { zipSync, strToU8 } = require('fflate');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const tema = process.argv[2] || 'light';
const out = path.join(__dirname, '../../test-results', `historial-${tema}`);
fs.mkdirSync(out, { recursive: true });
const carros = [{ id: 'uno', apodo: 'Corolla QA', marca: 'Toyota', modelo: 'Corolla', anio: 2019, motor: '1.8 L', combustible: 'gasolina', creado_ms: 1 }];
const viaje = (id, fecha, metros) => {
  const resumen = { id, nombre: `Viaje ${id.slice(-1)} QA`, fechaLocal: fecha, inicioMs: Date.parse(fecha + 'T12:00:00-05:00'),
    segundos: 1800, metros, maximaKmh: null, origen: 'manual', parcial: false, kmLitro: null, precioLitro: null,
    corteConsumo: 'registro-manual', contexto: { carroId: 'uno', apodo: 'Corolla QA', combustible: 'gasolina', consumo: null, carga: null } };
  return { id, carro_id: 'uno', inicio_ms: resumen.inicioMs, resumen: JSON.stringify(resumen) };
};
const viajes = [viaje('00000000-0000-4000-8000-00000000000a', '2026-12-31', 24000), viaje('00000000-0000-4000-8000-00000000000b', '2027-01-02', 6000)];
const ev = (id, campos) => ({ id, carro_id: 'uno', tipo: 'odometro', fecha: '2026-12-25', odometro_km: null, costo_centavos: null, titulo: null,
  notas: null, litros: null, tanque_lleno: null, recordatorio_id: null, creado_ms: 1, ...campos });
const eventos = [
  ev('lectura', { odometro_km: 45000 }),
  ev('aceite', { tipo: 'mantenimiento', fecha: '2026-11-14', odometro_km: 44000, costo_centavos: 5700, titulo: 'Cambio de aceite' }),
];
const items = [{ id: 'i1', evento_id: 'aceite', descripcion: 'Cambio de aceite', costo_centavos: 5700 }];
// Aviso por km desde 40,000 cada 5,000 → meta 45,000: solo los viajes (≈ 45,030) la pasan.
const recordatorios = [{ id: 'aceite-qa', carro_id: 'uno', titulo: 'Cambio de aceite', cada_dias: null, cada_km: 5000,
  fecha: '2026-10-01', desde_km: 40000, activo: 1, creado_ms: 1 }];
const respaldo = Buffer.from(zipSync({ 'datos.json': strToU8(JSON.stringify({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 7, creada: '2027-01-04T04:30:00.000Z',
  conteos: { carros: 1, registros: eventos.length, items: items.length, avisos: 1, viajes: viajes.length, fotos: 0 },
  tablas: { carros, viajes, eventos, recordatorios, items, fotos: [], mensajes_ia: [], ajustes: [] },
})) }));

(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: tema, timezoneId: 'UTC', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2027-01-04T04:30:00Z'));
  // Sustituto de la hoja de compartir del sistema: guarda el texto para revisarlo.
  await page.addInitScript(() => { window.__compartido = null; navigator.share = async (datos) => { window.__compartido = datos.text ?? datos.message ?? JSON.stringify(datos); }; });
  const errores = [];
  page.on('pageerror', error => errores.push(error.message));
  const b = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const ver = value => page.getByText(value, { exact: typeof value === 'string' }).filter({ visible: true }).first().waitFor();
  try {
    await page.goto(base);
    await b(/^Tus datos/).click();
    const selector = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await selector).setFiles({ name: 'historial.zip', mimeType: 'application/zip', buffer: respaldo });
    await b('Reemplazar').click();
    await ver(/^Listo\. Volviste a la copia del/);

    // T5: al anotar el mismo trabajo, aparece lo que pagó la última vez.
    await page.goto(base + '/evento?carroId=uno&tipo=mantenimiento');
    await b('+ Cambio de aceite').click();
    await ver('Por este trabajo pagaste $57.00 el 14 nov 2026');
    await page.screenshot({ path: path.join(out, '01-precio-anterior.png') });
    await b('+ Filtro de aire').click();
    assert.equal(await page.getByText(/Por este trabajo pagaste/).count(), 1, 'un trabajo sin historial no muestra precio anterior');

    // T6: la hoja de vida sale completa por el menú de compartir.
    await page.goto(base + '/ficha?carroId=uno');
    await page.getByTestId('compartir-hoja').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, '02-ficha-compartir.png') });
    await page.getByTestId('compartir-hoja').click();
    await page.waitForFunction(() => window.__compartido !== null);
    const hoja = await page.evaluate(() => window.__compartido);
    fs.writeFileSync(path.join(out, 'hoja-de-vida.txt'), hoja);
    for (const linea of ['Hoja de vida · Corolla QA', 'Toyota Corolla · 2019 · 1.8 L', 'Kilometraje del tablero: 45,000 km (25 dic 2026)',
      'Desde entonces, unos 30 km más en 2 viajes registrados en la app.', '- 14 nov 2026 · Cambio de aceite · 44,000 km · $57.00',
      'Generada el 4 ene 2027 con los datos que anotó su dueño en Garage Spaceboard. No es una inspección.']) assert.ok(hoja.includes(linea), `falta «${linea}» en:\n${hoja}`);

    // T4: Recordatorios usa el mismo km estimado.
    await page.goto(base + '/recordatorios');
    await ver('Ya toca (estimado)');
    await ver('Tocaba a los 45,000 km');
    await page.screenshot({ path: path.join(out, '03-recordatorios.png') });
    assert.deepEqual(errores, []);
    console.log(`Historial ${tema}: precio anterior, hoja de vida compartida y Recordatorios estimado OK.`);
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'error.png') });
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
