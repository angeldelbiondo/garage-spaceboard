/* global __dirname */
const { chromium } = require('playwright');
const { zipSync, unzipSync, strToU8, strFromU8 } = require('fflate');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const variante = require('../src/datos/consumo-referencias.json').find(r => r.marca === 'Nissan'
  && r.modelo === 'Sentra' && r.anio === 2024 && r.transmision === 'cvt' && /canad/i.test(r.mercado));
assert.ok(variante);
const carro = { id: 'sentra', apodo: 'Sentra de prueba', marca: 'Nissan', modelo: 'Sentra', anio: 2024,
  motor: '2.0 L', combustible: 'gasolina', transmision: 'cvt', traccion: 'delantera',
  carroceria: 'sedan', creado_ms: 1, referencia_consumo_id: variante.id };
const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const colorScheme = process.argv[2] || 'light';
const out = path.join(__dirname, '../../test-results', `rutas-${colorScheme}`);
fs.mkdirSync(out, { recursive: true });
const carga = (id, fecha, odometro, litros, monto) => ({
  id, carro_id: carro.id, tipo: 'combustible', fecha, odometro_km: odometro, litros, costo_centavos: monto,
  tanque_lleno: Number(odometro !== null), creado_ms: 1,
});
const eventos = [
  carga('base', '2026-11-10', 10000, 20, 1800),
  carga('cierre', '2026-11-11', 10360, 30, 3300),
  carga('incompleta', '2026-11-12', null, null, 9999),
  carga('futura', '2080-01-01', 10400, 10, 9999),
];
const legado = { id: 'd9704334-9c58-4e59-a35a-713dcabb85d9', nombre: 'Viaje anterior ficticio', inicioMs: 1,
  segundos: 120, metros: 12000, maximaKmh: null, origen: 'manual', parcial: false, kmLitro: 12, precioLitro: 1 };
const respaldo = archivo({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 7, creada: '2026-11-15T12:00:00.000Z',
  conteos: { carros: 2, registros: eventos.length, items: 0, avisos: 0, viajes: 1, fotos: 0 },
  tablas: { carros: [carro, { id: 'ev', apodo: 'Eléctrico de prueba', combustible: 'electrico', creado_ms: 2 }],
    recordatorios: [], eventos, items: [], fotos: [], mensajes_ia: [],
    viajes: [{ id: legado.id, carro_id: null, inicio_ms: 1, resumen: JSON.stringify(legado) }], ajustes: [] },
});

fs.writeFileSync(path.join(out, 'rutas-prueba.zip'), respaldo);

function archivo(datos) {
  return Buffer.from(zipSync({ 'datos.json': strToU8(JSON.stringify(datos)) }));
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme,
    timezoneId: 'America/Panama', reducedMotion: 'reduce', acceptDownloads: true });
  const errores = [];
  page.on('pageerror', error => errores.push(error.message));
  const b = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const ver = text => page.getByText(text, { exact: typeof text === 'string' }).filter({ visible: true }).waitFor();
  const capturar = async nombre => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await b('Guardar viaje').scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width);
      await page.screenshot({ path: path.join(out, `${nombre}-${width}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  async function restaurar(bytes) {
    const selector = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await selector).setFiles({ name: 'rutas-prueba.zip', mimeType: 'application/zip', buffer: bytes });
    await b('Reemplazar').click();
    await ver(/^Listo\. Volviste a la copia del/);
  }
  async function guardar() {
    await b('Guardar viaje').click();
    await b('Ver mis rutas').click();
    // «Ver mis rutas» navega dentro de la app: se espera a que Rutas cargue su lista antes de cualquier goto que venga después.
    // El botón cambia de rótulo según la vista guardada (historial completo o semana), así que se aceptan los dos.
    await b(/^(Ver todo el historial|Ver viajes de la semana)$/).waitFor();
  }
  const abrir = nombre => b(new RegExp('^' + nombre)).click();
  const km = () => page.getByLabel('¿Cuántos km recorriste?');

  try {
    await page.goto(base);
    await b(/^Tus datos/).click();
    await restaurar(respaldo);
    await page.goto(base + '/rutas');
    await b('Ver un ejemplo').click();
    await ver('$2.20');
    await ver(/^Son datos ficticios/);
    await b('Volver a Rutas').click();
    await b('Ver todo el historial').click();
    await abrir(legado.nombre);
    await ver('Datos del viaje original, guardados sin fuente registrada.');
    await ver('$1.00');
    await b('Volver').click();
    await b('Registrar con GPS').click();
    // Navega dentro de la app: se espera el destino antes de elegir el carro (carrera vista bajo carga).
    await ver('Registra tu recorrido');
    await b(/Sentra de prueba/).click();
    await b('Registrar a mano').click();
    await ver(/cargas disponibles al abrir el registro manual/);
    await ver(/La hora de apertura no indica la hora de salida/);
    await ver(/Medido de lleno a lleno.*10 nov 2026 al 11 nov 2026/);
    await ver('$1.10 / L · Carga del 11 nov 2026');
    await page.getByLabel('¿Cómo se llama este viaje?').fill('Al Valle QA');
    await km().fill('24');
    await ver('$2.20');
    await capturar('01-manual');
    await b(/Eléctrico de prueba/).click();
    await ver(/Carro eléctrico/);
    assert.equal(await page.getByText('$2.20', { exact: true }).count(), 0);
    await capturar('02-electrico');
    await b(/Sentra de prueba/).click();
    await ver('$2.20');
    await guardar();
    await page.reload();
    await abrir('Al Valle QA');
    await ver('$2.20');
    await ver(/cargas disponibles al abrir el registro manual/);
    await km().fill('48');
    await ver('$4.40');
    await guardar();
    await b('Registrar con GPS').click();
    // Navega dentro de la app: se espera el destino antes de elegir el carro (carrera vista bajo carga).
    await ver('Registra tu recorrido');
    await b(/Sentra de prueba/).click();
    await b('Registrar a mano').click();
    await b('Otra fecha').click();
    const fecha = page.getByLabel('¿Cuándo fue el viaje? Día, mes y año');
    await fecha.fill('01/01/2080');
    await ver('Elige una fecha válida hasta hoy.');
    assert.equal(await b('Guardar viaje').getAttribute('aria-disabled'), 'true');
    await fecha.fill('11/11/2026');
    await ver('Como el viaje no tiene hora registrada, usamos cargas de días anteriores.');
    await ver(/Referencia confirmada en Garaje.*2024/);
    await ver('$0.90 / L · Carga del 10 nov 2026');
    await page.getByLabel('¿Cómo se llama este viaje?').fill('Viaje de noviembre QA');
    await km().fill('24');
    await guardar();
    await page.goto(base);
    await b(/^Tus datos/).click();
    const descarga = page.waitForEvent('download');
    await b('Guardar una copia').click();
    const destino = path.join(out, 'exportada.zip');
    await (await descarga).saveAs(destino);
    const bytes = fs.readFileSync(destino);
    const copia = JSON.parse(strFromU8(unzipSync(bytes)['datos.json']));
    assert.equal(copia.tablas.viajes.length, 3);
    const asociado = copia.tablas.viajes.find(v => JSON.parse(v.resumen).nombre === 'Al Valle QA');
    assert.equal(asociado.carro_id, carro.id);
    assert.equal(JSON.parse(asociado.resumen).corteConsumo, 'registro-manual');
    assert.equal(JSON.parse(asociado.resumen).contexto.carga.id, 'cierre');
    assert.equal(JSON.parse(asociado.resumen).contexto.apodo, carro.apodo);
    copia.tablas.carros[0].apodo = 'Apodo nuevo de prueba';
    copia.tablas.eventos = [];
    copia.conteos.registros = 0;
    await restaurar(archivo(copia));
    await page.goto(base + '/rutas');
    await abrir('Al Valle QA');
    await ver('$4.40');
    await ver('Sentra de prueba');
    await ver('$1.10 / L · Carga del 11 nov 2026');
    await capturar('03-reabierto');
    await b('Volver').click();
    await b('Ver todo el historial').click();
    await abrir('Viaje de noviembre QA');
    await ver('Fecha del viaje · 11 nov 2026');
    await ver('$0.90 / L · Carga del 10 nov 2026');
    await km().fill('30');
    await guardar();
    await abrir('Viaje de noviembre QA');
    await ver('Fecha del viaje · 11 nov 2026');
    assert.equal(await km().inputValue(), '30');
    await ver('$0.90 / L · Carga del 10 nov 2026');
    await b('Volver').click();
    await b('Registrar con GPS').click();
    await page.context().clearPermissions();
    await page.evaluate(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fallo) => fallo({ code: 1, PERMISSION_DENIED: 1, message: 'Permiso denegado en QA' });
    });
    await b(/Apodo nuevo de prueba/).click();
    await b('Iniciar viaje').click();
    await ver(/Puedes intentar de nuevo o registrar el viaje a mano|ubicación está desactivada|No pudimos acceder/);
    await b('Registrar a mano').click();
    await ver(/Referencia confirmada.*2024/);
    await ver('Falta una carga de este carro con litros y monto disponible al abrir el registro manual.');
    await km().fill('24');
    await ver(/L estimados/);
    assert.equal(await page.getByText('$2.20', { exact: true }).count(), 0);
    await capturar('04-referencia-sin-precio');

    await page.goto(base + '/rutas');
    await page.evaluate(() => {
      const punto = longitude => ({
        timestamp: Date.now(),
        coords: { latitude: 8.99, longitude, accuracy: 5, speed: 14 },
      });
      navigator.geolocation.getCurrentPosition = recibir => recibir(punto(-79.58));
      navigator.geolocation.watchPosition = recibir => {
        const primero = setTimeout(() => recibir(punto(-79.58)), 100);
        const segundo = setTimeout(() => recibir(punto(-79.5799)), 1200);
        navigator.geolocation.clearWatch = () => { clearTimeout(primero); clearTimeout(segundo); };
        return segundo;
      };
    });
    await b('Registrar con GPS').click();
    // Navega dentro de la app: se espera el destino antes de elegir el carro (carrera vista bajo carga).
    await ver('Registra tu recorrido');
    await b(/Apodo nuevo de prueba/).click();
    await b('Iniciar viaje').click();
    await ver('Registrando la ruta');
    await ver('0.01 km');
    await b('Terminar viaje').click();
    await ver('Tu recorrido');
    await ver('Para estimar usamos las cargas registradas al iniciar el GPS.');
    await ver(/Referencia confirmada.*2024/);
    await b(/Eléctrico de prueba/).click();
    await ver(/Carro eléctrico/);
    await b(/Apodo nuevo de prueba/).click();
    await ver(/Referencia confirmada.*2024/);
    await page.getByLabel('¿Cómo se llama este viaje?').fill('GPS simulado QA');
    await guardar();
    await abrir('GPS simulado QA');
    await ver('Apodo nuevo de prueba');
    assert.deepEqual(errores, []);
    console.log(`Rutas ${colorScheme}: ejemplo, legado, elección, eléctrico, estimación parcial, edición, restauración y GPS simulado OK`);
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'error.png') });
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
