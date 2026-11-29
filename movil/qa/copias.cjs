/* global __dirname */
const { chromium } = require('playwright');
const { zipSync, unzipSync, strToU8, strFromU8 } = require('fflate');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');
const colorScheme = process.argv[3] || 'light';
const out = process.argv[2] || path.join(__dirname, '../../test-results', `copias-${colorScheme}`);
fs.mkdirSync(out, { recursive: true });
const tablas = ['carros', 'recordatorios', 'eventos', 'items', 'fotos', 'mensajes_ia', 'viajes', 'ajustes'];
function datos(n = 1, fotos = []) {
  const t = Object.fromEntries(tablas.map(t => [t, []]));
  for (let i = 0; i < n; i++) t.carros.push({ id: `carro-${i}`, apodo: i ? `Carro de prueba ${i + 1}` : 'Hilux de prueba', marca: 'Toyota', modelo: 'Hilux', anio: 2024, combustible: 'diesel', creado_ms: 1, foto: i === 0 ? fotos[0] || null : null, carroceria: 'pickup' });
  if (n) {
    t.recordatorios.push({ id: 'aviso', carro_id: 'carro-0', titulo: 'Cambio de aceite', fecha: '2026-11-12', cada_km: 5000, desde_km: 18000, creado_ms: 1 });
    t.eventos.push({ id: 'evento', carro_id: 'carro-0', tipo: 'mantenimiento', fecha: '2026-11-12', odometro_km: 18000, titulo: 'Aceite y filtro', costo_centavos: 5700, recordatorio_id: 'aviso', creado_ms: 1 });
    t.items.push({ id: 'item', evento_id: 'evento', descripcion: 'Aceite y filtro', costo_centavos: 5700 });
    t.mensajes_ia.push({ id: 'mensaje', carro_id: 'carro-0', rol: 'persona', texto: 'Datos ficticios para QA', creado_ms: 1 });
    const v = { id: randomUUID(), nombre: 'Ruta ficticia', inicioMs: 1, segundos: 60, metros: 200, maximaKmh: 20, origen: 'manual', parcial: false, kmLitro: null, precioLitro: null };
    t.viajes.push({ id: v.id, inicio_ms: 1, resumen: JSON.stringify(v), carro_id: 'carro-0' });
    t.fotos = fotos.map((f, i) => ({ id: `foto-${i}`, evento_id: 'evento', archivo: f, creado_ms: 1 }));
  }
  return { formato: 'garage-spaceboard-copia', version: 1, esquema: 6, creada: '2026-11-12T12:00:00.000Z', conteos: { carros: n, registros: n ? 1 : 0, items: n ? 1 : 0, avisos: n ? 1 : 0, viajes: n ? 1 : 0, fotos: fotos.length }, tablas: t };
}
const zip = (d, fotos = {}) => zipSync({ 'datos.json': [strToU8(JSON.stringify(d)), { level: 6 }], ...Object.fromEntries(Object.entries(fotos).map(([n, b]) => [`fotos/${n}`, [b, { level: 0 }]])) });
(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme, reducedMotion: 'reduce', acceptDownloads: true, timezoneId: 'America/Panama' });
  page.setDefaultTimeout(60000);
  const errores = []; page.on('pageerror', e => errores.push(e.message));
  const b = name => page.getByRole('button', { name, exact: true });
  const foto = async nombre => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, 'sin desborde');
      await page.screenshot({ path: `${out}/${nombre}-${width}.png` });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  const cargar = async archivo => {
    const selector = page.waitForEvent('filechooser'); await b('Restaurar una copia').click(); await (await selector).setFiles(archivo);
  };
  const confirmar = async () => { await b('Reemplazar').click(); await page.getByText(/^Listo\. Volviste a la copia del/).waitFor(); };
  const guardar = async (nombre, boton = 'Guardar una copia') => {
    const descargar = page.waitForEvent('download'); await b(boton).click(); const d = await descargar;
    await d.saveAs(`${out}/${nombre}.zip`); await page.getByText(/^Descarga solicitada\./).waitFor();
    return JSON.parse(strFromU8(unzipSync(fs.readFileSync(`${out}/${nombre}.zip`))['datos.json']));
  };
  try {
    await page.goto(process.env.QA_BASE_URL || 'http://localhost:8081');
    await page.getByRole('button', { name: /^Tus datos/ }).click(); await page.getByRole('heading', { name: 'Tus datos', exact: true }).waitFor();
    await page.getByText('Agrega un carro y tendrás algo que guardar', { exact: true }).waitFor();
    assert.equal(await b('Guardar una copia').getAttribute('aria-disabled'), 'true');
    assert.notEqual(await b('Restaurar una copia').getAttribute('aria-disabled'), 'true');
    await foto('1-vacio');
    const nombre = `${randomUUID()}.jpg`;
    const imagen = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#456'; x.fillRect(0, 0, 800, 600); return c.toDataURL('image/jpeg').split(',')[1]; }), 'base64');
    const a = datos(1, [nombre]);
    const fuente = `${out}/fuente.zip`; fs.writeFileSync(fuente, zip(a, { [nombre]: imagen }));
    await cargar(fuente); await b('Reemplazar').waitFor();
    await page.getByText(/Reemplaza lo que tienes ahora.*0 carros, 0 registros/).waitFor(); await foto('2-vista-previa-vacio');
    await b('Cancelar').click(); await page.getByText('Agrega un carro y tendrás algo que guardar', { exact: true }).waitFor();
    await cargar(fuente); await confirmar(); await foto('3-despues-restaurar');
    await b('Volver al garaje').click(); await page.getByRole('button', { name: /^Tus datos/ }).click();
    await b('Guardar una copia').waitFor(); await foto('4-con-carro');
    const guardada = await guardar('guardada');
    assert.deepEqual(guardada.conteos, a.conteos); assert.equal(guardada.tablas.mensajes_ia.length, 1);
    assert.equal(guardada.tablas.ajustes.some(f => f.clave === 'copia_previa'), false);
    await page.getByText(/^Última preparación:/).waitFor();
    assert.equal(await page.getByText(/^Copia guardada:/).count(), 0);
    await guardar('reintento', 'Reintentar descarga');
    assert.deepEqual(fs.readFileSync(`${out}/reintento.zip`), fs.readFileSync(`${out}/guardada.zip`));
    await foto('5-descarga-solicitada');
    // Una exportación caducada debe liberar cuota antes de empezar el siguiente ZIP.
    await page.evaluate(async () => {
      const raiz = await navigator.storage.getDirectory(); const exportadas = await raiz.getDirectoryHandle('exportadas');
      const carpeta = await exportadas.getDirectoryHandle('caducada', { create: true }); const f = await carpeta.getFileHandle('caducada.zip', { create: true }); const w = await f.createWritable(); await w.write('prueba'); await w.close();
      window.__getFileCopia = FileSystemFileHandle.prototype.getFile;
      window.__writeCopia = FileSystemFileHandle.prototype.createWritable;
      FileSystemFileHandle.prototype.getFile = async function() { const f = await window.__getFileCopia.call(this); return this.name === 'caducada.zip' ? new File([f], f.name, { lastModified: Date.now() - 172800000 }) : f; };
      FileSystemFileHandle.prototype.createWritable = async function(...args) {
        let caducada = false; try { await exportadas.getDirectoryHandle('caducada'); caducada = true; } catch {}
        if (caducada) throw new DOMException('Cuota simulada hasta limpiar la exportación caducada', 'QuotaExceededError');
        return window.__writeCopia.apply(this, args);
      };
    });
    try { assert.deepEqual((await guardar('tras-cuota-recuperada')).conteos, a.conteos); }
    finally { await page.evaluate(() => { FileSystemFileHandle.prototype.getFile = window.__getFileCopia; FileSystemFileHandle.prototype.createWritable = window.__writeCopia; }); }
    const otro = `${out}/otra.zip`; fs.writeFileSync(otro, zip(datos(2)));
    await cargar(otro); await page.getByText(/Reemplaza lo que tienes ahora.*1 carro, 1 registro/).waitFor(); await foto('6-vista-previa');
    await confirmar(); await foto('7-reemplazado');
    assert.equal(await b('Reintentar descarga').count(), 0, 'no se ofrece el ZIP del garaje anterior después de reemplazar');
    await page.reload(); await b('Deshacer').waitFor(); await b('Deshacer').click();
    await page.getByText(/Reemplaza lo que tienes ahora.*2 carros, 1 registro/).waitFor();
    await b('Deshacer').click(); await page.getByText('Listo. Recuperaste el garaje anterior.', { exact: true }).waitFor();
    await foto('8-deshacer'); assert.deepEqual((await guardar('tras-deshacer')).conteos, a.conteos);
    const danada = new Uint8Array(fs.readFileSync(fuente)); const offset = Buffer.from(danada).indexOf(imagen.subarray(0, 64)); assert.ok(offset > 0); danada[offset + 100] ^= 1;
    const casos = [ ['ajena', zip({ formato: 'otra-app' }), 'Este archivo no es una copia de Garage Spaceboard.'],
      ['nueva', zip({ ...a, esquema: 999 }), 'Esta copia viene de una versión más nueva. Actualiza la app y vuelve a intentar.'],
      ['danada', danada, 'No pudimos leer esta copia. Tus datos siguen igual.'] ];
    for (const [tipo, bytes, mensaje] of casos) {
      const archivo = `${out}/${tipo}.zip`; fs.writeFileSync(archivo, bytes);
      await cargar(archivo); await page.getByRole('alert').filter({ hasText: mensaje }).waitFor(); await foto(`9-error-${tipo}`);
      assert.deepEqual((await guardar(`tras-error-${tipo}`)).conteos, a.conteos);
    }
    if (process.env.QA_MEDIR === '1') {
      const grande = Buffer.from(await page.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d'); const p = x.createImageData(c.width, c.height);
        for (let i = 0; i < p.data.length; i += 65536) crypto.getRandomValues(p.data.subarray(i, Math.min(i + 65536, p.data.length)));
        for (let i = 3; i < p.data.length; i += 4) p.data[i] = 255;
        x.putImageData(p, 0, 0); return c.toDataURL('image/jpeg', 0.94).split(',')[1];
      }), 'base64');
      const nombres = Array.from({ length: 30 }, () => `${randomUUID()}.jpg`);
      const lote = `${out}/30-fotos.zip`; fs.writeFileSync(lote, zip(datos(1, nombres), Object.fromEntries(nombres.map(n => [n, grande]))));
      const cdp = await page.context().newCDPSession(page);
      const medidas = [];
      async function medir(nombre, accion) {
        await cdp.send('HeapProfiler.collectGarbage'); const inicio = await cdp.send('Runtime.getHeapUsage'); const muestras = [];
        let activo = true;
        const muestreo = (async () => { while (activo) { muestras.push(await cdp.send('Runtime.getHeapUsage')); await new Promise(r => setTimeout(r, 50)); } })();
        const t = performance.now(); try { await accion(); } finally { activo = false; await muestreo; }
        const ms = performance.now() - t; await cdp.send('HeapProfiler.collectGarbage'); const fin = await cdp.send('Runtime.getHeapUsage');
        medidas.push({ nombre, ms: Math.round(ms), inicio, picoHeapMuestreado: Math.max(...muestras.map(m => m.usedSize)), picoBackingMuestreado: Math.max(...muestras.map(m => m.backingStorageSize || 0)), fin, muestras: muestras.length });
      }
      await medir('leer-vista-previa-30', async () => { await cargar(lote); await b('Reemplazar').waitFor(); });
      await medir('restaurar-30', confirmar);
      await medir('guardar-30', async () => { const d = await guardar('30-guardada'); assert.equal(d.conteos.fotos, 30); });
      const lectura = unzipSync(fs.readFileSync(`${out}/30-guardada.zip`));
      assert.equal(Object.keys(lectura).filter(n => n.startsWith('fotos/')).length, 30);
      for (const [nombre, contenido] of Object.entries(lectura)) if (nombre.startsWith('fotos/')) assert.deepEqual(Buffer.from(contenido), grande);
      fs.writeFileSync(`${out}/medidas-30-fotos.json`, JSON.stringify({ navegador: await browser.version(), fotoBytes: grande.length, zipBytes: fs.statSync(lote).size, medidas, nota: 'CDP Runtime.getHeapUsage de la página; muestras cada 50 ms. No mide memoria nativa ni el worker de SQLite. Fixture: 30 JPEG de ruido 1600x1200, mismo contenido con nombres distintos.' }, null, 2));
      console.log(JSON.stringify({ fotoBytes: grande.length, medidas: medidas.map(m => ({ nombre: m.nombre, ms: m.ms, picoHeapMuestreado: m.picoHeapMuestreado, picoBackingMuestreado: m.picoBackingMuestreado })) }));
    }
    assert.deepEqual(errores, []);
    console.log(`${colorScheme}: copia, vista previa, cancelar, reemplazar, Deshacer tras recarga, tres errores, fotos/conteos y 390/320: OK`);
  } catch(e) { console.error(e); await page.screenshot({ path: `${out}/fallo.png` }).catch(() => {}); throw e; }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
