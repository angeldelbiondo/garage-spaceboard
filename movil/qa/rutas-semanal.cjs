/* global __dirname */
const { chromium } = require('playwright');
const { zipSync, strToU8 } = require('fflate');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const tema = process.argv[2] || 'light';
const out = path.join(__dirname, '../../test-results', `rutas-semanal-${tema}`);
fs.mkdirSync(out, { recursive: true });
const carros = [
  { id: 'uno', apodo: 'Sentra semanal QA', combustible: 'gasolina', creado_ms: 1 },
  { id: 'ev', apodo: 'Eléctrico semanal QA', combustible: 'electrico', creado_ms: 2 },
];
const consumo = { tipo: 'medido', desde: '2026-11-01', hasta: '2026-11-10' };
const contexto = { carroId: 'uno', apodo: 'Sentra semanal QA', combustible: 'gasolina',
  consumo, carga: { id: 'recibo', fecha: '2026-11-10' } };
const modelo = { segundos: 1800, metros: 24000, maximaKmh: null, origen: 'manual', parcial: false, kmLitro: 12, precioLitro: 1.1, contexto };
function guardar(v) {
  const viaje = { ...modelo, id: randomUUID(), corteConsumo: 'registro-manual', ...v };
  return { id: viaje.id, carro_id: viaje.contexto?.carroId ?? null, inicio_ms: viaje.inicioMs, resumen: JSON.stringify(viaje) };
}
const viaje = (nombre, fecha, otros = {}) => guardar({ nombre, fechaLocal: fecha,
  inicioMs: Date.parse(fecha + 'T23:59:00-05:00'), ...otros });
const viajes = [
  viaje('Albrook semanal QA', '2026-12-31'),
  viaje('Tramo parcial QA', '2027-01-02', { metros: 6000, segundos: null, parcial: true, origen: 'gps', corteConsumo: 'inicio',
    contexto: { ...contexto, carga: null }, precioLitro: null }),
  viaje('Ruta eléctrica QA', '2027-01-03', { metros: 10000, segundos: 900, kmLitro: null, precioLitro: null,
    contexto: { carroId: 'ev', apodo: 'Eléctrico semanal QA', combustible: 'electrico', consumo: null, carga: null } }),
  viaje('Ruta sin carro QA', '2026-12-29', { metros: null, segundos: 300, kmLitro: null, precioLitro: null, contexto: null }),
  guardar({ nombre: 'Ruta anterior QA', metros: 3000, segundos: 600, contexto: undefined, corteConsumo: undefined,
    inicioMs: Date.parse('2027-01-04T04:15:00Z') }),
  viaje('Viaje en otra semana QA', '2026-12-22'),
  viaje('Viaje anterior al cruce QA', '2026-11-24'),
];
// Lectura real del carro 'uno': solo cuentan los viajes posteriores a ese día (31 dic y 2 ene = 24 + 6 km).
const eventos = [{ id: 'lectura-qa', carro_id: 'uno', tipo: 'odometro', fecha: '2026-12-25', odometro_km: 45000,
  litros: null, costo_centavos: null, tanque_lleno: null, creado_ms: 1 }];
const respaldo = Buffer.from(zipSync({ 'datos.json': strToU8(JSON.stringify({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 7, creada: '2027-01-04T04:30:00.000Z',
  conteos: { carros: 2, registros: eventos.length, items: 0, avisos: 0, viajes: viajes.length, fotos: 0 },
  tablas: { carros, viajes, eventos, recordatorios: [], items: [], fotos: [], mensajes_ia: [], ajustes: [] },
})) }));
fs.writeFileSync(path.join(out, 'rutas-semanal.zip'), respaldo);

(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: tema,
    timezoneId: 'UTC', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2027-01-04T04:30:00Z'));
  const errores = [];
  page.on('pageerror', error => errores.push(error.message));
  const b = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const texto = (value, scope = page) => scope.getByText(value, { exact: typeof value === 'string' }).filter({ visible: true });
  const ver = value => texto(value).waitFor();
  const metrica = async (rotulo, valor, cobertura) => {
    const tarjeta = page.getByTestId(rotulo);
    await texto(valor, tarjeta).waitFor();
    await texto(cobertura, tarjeta).waitFor();
  };
  const filtrar = async nombre => {
    await ver('Resumen semanal');
    if (!(await b(nombre).first().isVisible())) await b(/Carro ·/).click();
    await b(nombre).first().click();
  };
  const capturar = async nombre => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await texto('Resumen semanal').evaluate(titulo => titulo.scrollIntoView({ block: 'start' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width);
      await page.screenshot({ path: path.join(out, `${nombre}-${width}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  try {
    await page.goto(base + '/rutas');
    await ver('28 dic 2026 al 3 ene 2027');
    await ver(/Registra un viaje para ver aquí/);
    assert.equal(await page.getByTestId('Costo estimado').count(), 0);
    await b('Ver un ejemplo').click();
    await ver('$2.20');
    await b('Volver a Rutas').click();
    await ver(/Registra un viaje para ver aquí/);
    assert.equal(await page.getByTestId('Costo estimado').count(), 0);

    await page.goto(base);
    await b(/^Tus datos/).click();
    const selector = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await selector).setFiles({ name: 'rutas-semanal.zip', mimeType: 'application/zip', buffer: respaldo });
    await b('Reemplazar').click();
    await ver(/^Listo\. Volviste a la copia del/);
    await page.goto(base);
    await ver('Tablero 45,000 + 30 km de viajes');
    // En Mi garaje la unidad va aparte y chica; la etiqueta accesible lee cifra y unidad juntas.
    await b(/^Kilometraje actual: ≈ 45,030 km\./).waitFor();
    await b(/^Kilometraje actual/).click();
    await ver('≈ 45,030 km');
    await ver(/Última lectura: 45,000 km el 25 dic 2026\. Sumamos 30 km de 2 viajes de Rutas confirmados para este carro después de ese día\. Es un estimado/);
    await page.screenshot({ path: path.join(out, '00-km-estimado.png') });
    await b('Volver al garaje').click();
    // «Volver al garaje» navega dentro de la app: el goto solo va después de ver el destino (si no, la carga se aborta).
    await ver('Mi garaje');
    await page.goto(base + '/rutas');
    await ver('28 dic 2026 al 3 ene 2027');
    await metrica('Distancia registrada', '43 km', '4 de 5 viajes · 1 parcial');
    await metrica('Tiempo registrado', '1:00:00', '4 de 5 viajes');
    await metrica('Litros estimados', '2.5 L', '2 de 5 viajes · 1 parcial');
    await metrica('Costo estimado', '$2.20', '1 de 5 viajes');
    assert.equal(await b('Semana siguiente').getAttribute('aria-disabled'), 'true');
    await capturar('01-semana');

    await filtrar(/^(✓ )?Sin carro confirmado$/);
    await metrica('Costo estimado', 'Sin estimar', '0 de 2 viajes');
    await ver('Viaje anterior · Sin carro confirmado');
    await b(/^Ruta anterior QA/).click();
    await ver('Datos del viaje original, guardados sin fuente registrada.');
    await b('Volver').click();
    await filtrar(/^(✓ )?Eléctrico semanal QA$/);
    await metrica('Litros estimados', 'Sin estimar', '0 de 1 viaje');
    await filtrar(/^(✓ )?Sentra semanal QA$/);
    await metrica('Distancia registrada', '30 km', '2 de 2 viajes · 1 parcial');
    await b('Semana anterior').click();
    await ver('21 dic 2026 al 27 dic 2026');
    await ver('Viaje en otra semana QA');
    await b('Semana siguiente').click();
    await ver('28 dic 2026 al 3 ene 2027');
    await b('Semana anterior').click();
    await b('Semana anterior').click();
    await ver('No hay viajes guardados para esta semana y selección.');
    await b('Ir a la última semana con viajes').click();
    await ver('28 dic 2026 al 3 ene 2027');
    await b(/^Albrook semanal QA/).click();
    await page.getByLabel('¿Cuántos km recorriste?').fill('48');
    await b('Guardar viaje').click();
    await b('Ver mis rutas').click();
    await metrica('Costo estimado', '$4.40', '1 de 2 viajes');
    await metrica('Litros estimados', '4.5 L', '2 de 2 viajes · 1 parcial');
    await capturar('02-tras-editar');
    await b('Ver todo el historial').click();
    await ver('Viaje anterior al cruce QA');
    await b('Ver viajes de la semana').click();
    assert.equal(await texto('Viaje anterior al cruce QA').count(), 0);
    // El viaje editado a 48 km también mueve el estimado: 48 + 6 km sobre la lectura de 45,000.
    await page.goto(base);
    await b(/^Kilometraje actual: ≈ 45,054 km\./).waitFor();
    assert.deepEqual(errores, []);
    console.log(`Rutas semanal ${tema}: fechas de Panamá al cruzar año, parciales, selección, legado, edición y vacío OK.`);
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'error.png') });
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
