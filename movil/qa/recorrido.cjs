/* global __dirname */
// Recorrido visual completo para la prueba de uso simulada: primera vez (sin datos) y un garaje con historia real de ejemplo.
// Captura cada pantalla a 390 px; si la pantalla tiene más contenido abajo, una segunda captura desplazada.
const { chromium } = require('playwright');
const { zipSync, strToU8 } = require('fflate');
const { Buffer } = require('node:buffer');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.QA_BASE_URL || 'http://localhost:8081';
const tema = process.argv[2] || 'light';
const out = path.join(__dirname, '../../test-results', `recorrido-${tema}`);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const carros = [{ id: 'uno', apodo: 'Mi Corolla', marca: 'Toyota', modelo: 'Corolla', anio: 2019, motor: '1.8 L', combustible: 'gasolina', creado_ms: 1 }];
const viaje = (id, fecha, metros, nombre) => {
  const resumen = { id, nombre, fechaLocal: fecha, inicioMs: Date.parse(fecha + 'T12:00:00-05:00'),
    segundos: 1800, metros, maximaKmh: null, origen: 'manual', parcial: false, kmLitro: null, precioLitro: null,
    corteConsumo: 'registro-manual', contexto: { carroId: 'uno', apodo: 'Mi Corolla', combustible: 'gasolina', consumo: null, carga: null } };
  return { id, carro_id: 'uno', inicio_ms: resumen.inicioMs, resumen: JSON.stringify(resumen) };
};
const viajes = [viaje('00000000-0000-4000-8000-00000000000a', '2026-12-31', 24000, 'Casa a Albrook'),
  viaje('00000000-0000-4000-8000-00000000000b', '2027-01-02', 6000, 'Supermercado')];
const ev = (id, campos) => ({ id, carro_id: 'uno', tipo: 'odometro', fecha: '2026-12-25', odometro_km: null, costo_centavos: null, titulo: null,
  notas: null, litros: null, tanque_lleno: null, recordatorio_id: null, creado_ms: 1, ...campos });
const eventos = [
  ev('freno', { tipo: 'reparacion', fecha: '2026-08-02', odometro_km: 41000, costo_centavos: 12000, titulo: 'Pastillas de freno' }),
  ev('aceite', { tipo: 'mantenimiento', fecha: '2026-11-14', odometro_km: 44000, costo_centavos: 5700, titulo: 'Cambio de aceite y Filtro de aceite' }),
  ev('c1', { tipo: 'combustible', fecha: '2026-11-20', odometro_km: 44200, costo_centavos: 3500, litros: 30.5, tanque_lleno: 1 }),
  ev('c2', { tipo: 'combustible', fecha: '2026-12-05', odometro_km: 44620, costo_centavos: 3200, litros: 28, tanque_lleno: 1 }),
  ev('lectura', { odometro_km: 45000 }),
  ev('c3', { tipo: 'combustible', fecha: '2027-01-03', costo_centavos: 2500, litros: 21.5 }),
];
const items = [
  { id: 'i1', evento_id: 'aceite', descripcion: 'Cambio de aceite', costo_centavos: 4500 },
  { id: 'i2', evento_id: 'aceite', descripcion: 'Filtro de aceite', costo_centavos: 1200 },
  { id: 'i3', evento_id: 'freno', descripcion: 'Pastillas de freno', costo_centavos: 12000 },
];
const recordatorios = [
  { id: 'r-aceite', carro_id: 'uno', titulo: 'Cambio de aceite', cada_dias: null, cada_km: 5000, fecha: '2026-11-14', desde_km: 44000, activo: 1, creado_ms: 1 },
  { id: 'r-placa', carro_id: 'uno', titulo: 'Renovar la placa', cada_dias: null, cada_km: null, fecha: '2027-01-20', desde_km: null, activo: 1, creado_ms: 2 },
  { id: 'r-llantas', carro_id: 'uno', titulo: 'Revisar el aire de las llantas', cada_dias: 30, cada_km: null, fecha: '2026-12-01', desde_km: null, activo: 1, creado_ms: 3 },
];
const respaldo = Buffer.from(zipSync({ 'datos.json': strToU8(JSON.stringify({
  formato: 'garage-spaceboard-copia', version: 1, esquema: 7, creada: '2027-01-04T04:30:00.000Z',
  conteos: { carros: 1, registros: eventos.length, items: items.length, avisos: recordatorios.length, viajes: viajes.length, fotos: 0 },
  tablas: { carros, viajes, eventos, recordatorios, items, fotos: [], mensajes_ia: [], ajustes: [] },
})) }));

const indice = [];
(async () => {
  const browser = await chromium.launch({ channel: process.env.QA_CHROMIUM_CHANNEL || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: tema, timezoneId: 'UTC', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2027-01-03T20:00:00Z'));
  await page.addInitScript(() => { window.__compartido = null; navigator.share = async (d) => { window.__compartido = d.text ?? d.message ?? ''; }; });
  const b = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  // Espera a que no quede ningún «Cargando…» (el primer arranque en frío tarda) y a que la animación se asiente.
  const esperar = async () => {
    await page.waitForFunction(() => !document.body.innerText.includes('Cargando'), null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1200);
  };
  let n = 0;
  // Captura la vista y, si hay más contenido en un contenedor con scroll, otra desplazada al final.
  const foto = async (nombre, como) => {
    await esperar();
    n += 1;
    const archivo = `${String(n).padStart(2, '0')}-${nombre}.png`;
    await page.screenshot({ path: path.join(out, archivo) });
    indice.push({ archivo, como });
    const desplazo = await page.evaluate(() => {
      const caja = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 40 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY))
        .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
      if (!caja) return false;
      caja.scrollTop = caja.scrollHeight;
      return true;
    });
    if (desplazo) {
      await page.waitForTimeout(500);
      const abajo = archivo.replace('.png', '-abajo.png');
      await page.screenshot({ path: path.join(out, abajo) });
      indice.push({ archivo: abajo, como: `${como} (desplazado hasta el final)` });
    }
  };
  try {
    // A. Primera vez: sin ningún dato.
    await page.goto(base);
    await foto('primera-vez-inicio', 'Abre la app por primera vez, sin datos');
    await page.goto(base + '/rutas');
    await foto('primera-vez-rutas', 'Pestaña Rutas sin datos');
    await page.goto(base + '/recordatorios');
    await foto('primera-vez-recordatorios', 'Pestaña Recordatorios sin datos');
    await page.goto(base + '/ia');
    await foto('primera-vez-ia', 'Pestaña IA');
    await page.goto(base + '/carro');
    await foto('agregar-carro-paso1', 'Toca «Agregar carro»: primer paso del alta');

    // B. Garaje con historia (restaurado desde una copia de ejemplo).
    await page.goto(base);
    await b(/^Tus datos/).click();
    const selector = page.waitForEvent('filechooser');
    await b('Restaurar una copia').click();
    await (await selector).setFiles({ name: 'recorrido.zip', mimeType: 'application/zip', buffer: respaldo });
    await b('Reemplazar').click();
    await page.getByText(/^Listo\. Volviste a la copia del/).first().waitFor();
    await foto('tus-datos-restaurado', 'Pantalla Tus datos después de restaurar una copia');
    await page.goto(base);
    await foto('garaje', 'Mi garaje con un carro y su historia');
    await page.getByTestId('panel-garaje').screenshot({ path: path.join(out, '07b-garaje-tarjetas.png') });
    indice.push({ archivo: '07b-garaje-tarjetas.png', como: 'Mi garaje: las cuatro tarjetas (km, servicio, gasto, consumo) completas' });
    await b('Registrar').first().click();
    await foto('registrar-menu', 'Toca «Registrar»: menú de tipos de registro');
    await page.goto(base + '/evento?carroId=uno&tipo=combustible');
    await foto('cargar-combustible', 'Elige «Combustible»: la última carga ya es de hoy, el atajo avisa que estaría repetida');
    // La última carga del fixture es de hoy: el atajo tiene que avisarlo en línea, sin modal.
    assert.ok(await page.getByTestId('carga-repetida').isVisible(), 'el atajo avisa que la carga de hoy ya está anotada');
    assert.equal(await b('Sí, cargué otra vez: guardar').count(), 1);
    await b('Ayer').first().click();
    assert.equal(await page.getByTestId('carga-repetida').count(), 0, 'con «Ayer» ya no es la misma carga');
    await page.getByText('Nueva carga · 2 ene 2027. Kilometraje y tanque quedan sin anotar.').waitFor();
    await foto('cargar-combustible-ayer', 'En el atajo, toca «Ayer»: la nueva carga queda para el 2 ene');
    // R2: la ayuda de litros pide punto para los decimales, como lo dice la bomba.
    await b('+ Litros y kilometraje, para calcular tu consumo').click();
    await page.getByText('Lo dice la bomba o el recibo. Usa punto para los decimales, por ejemplo 32.5.', { exact: true }).waitFor();
    await foto('cargar-combustible-litros', 'Abre «Litros y kilometraje, para calcular tu consumo»: la ayuda pide punto para los decimales');
    // H10: una lectura del tablero menor que la de un día anterior no se guarda sin confirmar: el aviso va en línea.
    await page.goto(base + '/evento?carroId=uno&tipo=odometro');
    await page.getByLabel('¿Cuántos km marca el tablero?').fill('44000');
    await b('Guardar').click();
    await page.getByTestId('lectura-por-revisar').waitFor();
    await page.getByText('Esta lectura es menor que la del 25 dic 2026 (45,000 km). ¿Es correcta?', { exact: true }).waitFor();
    assert.equal(await b('Sí, guardar').count(), 1, 'el botón principal confirma la lectura sospechosa');
    assert.equal(await page.getByText('¡Registro guardado!').count(), 0, 'la lectura menor todavía no se guarda');
    await foto('lectura-menor', 'Escribe una lectura menor que la del 25 dic y toca «Guardar»: aviso en línea con «Sí, guardar»');
    // Cambiar el km borra el aviso; con 45,500 km la lectura ya no baja ni sube de golpe.
    await page.getByLabel('¿Cuántos km marca el tablero?').fill('45500');
    assert.equal(await page.getByTestId('lectura-por-revisar').count(), 0, 'cambiar el km borra el aviso');
    // R2: 45,500 km con fecha 1 dic 2026 es mayor que la lectura del 5 dic (44,620 km): aviso en línea, con el año, y no se guarda.
    await b('Otra fecha').click();
    await page.getByLabel('¿Cuándo lo viste? Día, mes y año').fill('01/12/2026');
    await b('Guardar').click();
    await page.getByTestId('lectura-por-revisar').waitFor();
    await page.getByText('Esta lectura es mayor que la del 5 dic 2026 (44,620 km). ¿Es correcta?', { exact: true }).waitFor();
    assert.equal(await page.getByText('¡Registro guardado!').count(), 0, 'la lectura posterior tampoco se guarda sin confirmar');
    await foto('lectura-posterior', 'Cambia la fecha a 1 dic 2026 con 45,500 km y toca «Guardar»: aviso por la lectura del 5 dic');
    await page.goto(base + '/evento?carroId=uno&tipo=mantenimiento');
    await b('+ Cambio de aceite').click();
    // Un solo trabajo: una sola casilla de dinero.
    assert.equal(await page.getByLabel(/^Costo de .* en dólares/).count(), 0, 'con un trabajo no hay costo por trabajo');
    await page.getByText('¿Cuánto pagaste?', { exact: true }).waitFor();
    await foto('mantenimiento-precio-anterior', 'Elige «Mantenimiento» y toca «+ Cambio de aceite»: un solo monto');
    await b('+ Filtro de aceite').click();
    assert.equal(await page.getByLabel(/^Costo de .* en dólares/).count(), 2, 'con dos trabajos vuelve el costo de cada uno');
    await page.getByText('¿Cuánto pagaste en total?', { exact: true }).waitFor();
    // El total del servicio anterior se dice una vez, no en cada fila.
    assert.equal(await page.getByText(/servicio completo: \$57\.00/).count(), 1, '«servicio completo» una sola vez');
    // Suma en vivo entre los trabajos y el total, y aviso si el total escrito no coincide.
    await page.getByLabel('Costo de Cambio de aceite en dólares (opcional)').fill('45');
    await page.getByLabel('Costo de Filtro de aceite en dólares (opcional)').fill('12');
    await page.getByText('Suma de los trabajos: $57.00', { exact: true }).waitFor();
    await page.getByText('Si lo dejas vacío, usamos la suma de arriba: $57.00.', { exact: true }).waitFor();
    await page.getByLabel('¿Cuánto pagaste en total?').fill('60');
    await page.getByText('No coincide con la suma de los trabajos ($57.00). Guardamos el total que escribiste.', { exact: true }).waitFor();
    await page.getByLabel('¿Cuánto pagaste en total?').fill('57');
    await page.getByText('Coincide con la suma de los trabajos.', { exact: true }).waitFor();
    await foto('mantenimiento-dos-trabajos', 'Toca también «+ Filtro de aceite»: costo de cada uno y total');
    // H09: con el total vacío, al quitar uno de los dos trabajos el monto del que queda pasa al total y no se pierde.
    await page.getByLabel('¿Cuánto pagaste en total?').fill('');
    await b('Quitar Filtro de aceite').click();
    await page.getByText('¿Cuánto pagaste?', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('¿Cuánto pagaste?', { exact: true }).inputValue(), '45', 'el monto del trabajo que queda pasa al total');
    // H14: un monto que no se entiende («45.678») se avisa en la casilla y no se guarda.
    await page.getByLabel('¿Cuánto pagaste?', { exact: true }).fill('45.678');
    await page.getByText('Revisa los montos: usa números como 45.50.', { exact: true }).waitFor();
    await page.getByLabel('¿Cuánto pagaste?', { exact: true }).fill('45');
    // R2 (H09): con el total escrito a mano, quitar un trabajo pasa su monto al total y se dice en línea; editar el total borra el aviso.
    await b('+ Filtro de aceite').click();
    await page.getByLabel('¿Cuánto pagaste en total?').fill('60');
    await b('Quitar Filtro de aceite').click();
    await page.getByText('Ajustamos el total a $45.00, el monto del trabajo que queda.', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('¿Cuánto pagaste?', { exact: true }).inputValue(), '45', 'el total ajustado es el monto del trabajo que queda');
    await foto('mantenimiento-ajuste-total', 'Total escrito a mano y quitas «Filtro de aceite»: el total pasa a $45.00 y se dice en línea');
    await page.getByLabel('¿Cuánto pagaste?', { exact: true }).fill('50');
    assert.equal(await page.getByText(/Ajustamos el total/).count(), 0, 'editar el total borra el aviso');
    // R3 (H09): si el total ya es el monto que queda (y no es la suma), quitar el otro trabajo no cambia el total ni avisa.
    await b('+ Filtro de aceite').click();
    await page.getByLabel('Costo de Cambio de aceite en dólares (opcional)').fill('45');
    await page.getByLabel('Costo de Filtro de aceite en dólares (opcional)').fill('12');
    await page.getByLabel('¿Cuánto pagaste en total?').fill('45');
    await b('Quitar Filtro de aceite').click();
    await page.getByText('¿Cuánto pagaste?', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('¿Cuánto pagaste?', { exact: true }).inputValue(), '45', 'el total ya era el monto que queda');
    assert.equal(await page.getByText(/Ajustamos el total/).count(), 0, 'si el total no cambia de valor, no hay aviso');
    await page.goto(base + '/ficha?carroId=uno');
    await foto('ficha', 'Toca el carro en Mi garaje: la Ficha');
    await page.getByTestId('compartir-hoja').click();
    await page.waitForFunction(() => window.__compartido !== null);
    fs.writeFileSync(path.join(out, 'hoja-de-vida.txt'), await page.evaluate(() => window.__compartido));
    indice.push({ archivo: 'hoja-de-vida.txt', como: 'Toca «Compartir hoja de vida»: este texto va a WhatsApp' });
    for (const dato of ['gasto', 'consumo', 'servicio', 'km']) {
      await page.goto(base + `/panel?carroId=uno&dato=${dato}`);
      await foto(`detalle-${dato}`, `Toca la tarjeta «${{ gasto: 'Gasto del mes', consumo: 'Consumo', servicio: 'Próximo servicio', km: 'Kilometraje actual' }[dato]}» en Mi garaje`);
    }
    await page.goto(base + '/recordatorios');
    await foto('recordatorios', 'Pestaña Recordatorios con tres avisos');
    await page.goto(base + '/aviso?carroId=uno');
    await foto('nuevo-recordatorio', 'Toca «Crear recordatorio»');
    await page.goto(base + '/rutas');
    await foto('rutas', 'Pestaña Rutas con dos viajes de la semana');
    // Los viajes del fixture se guardaron sin consumo: la cifra explica por qué y ofrece el siguiente paso.
    assert.equal(await page.getByText('Sin dato', { exact: true }).count(), 0, 'ya no queda «Sin dato» sin explicación');
    // El carro ya midió su consumo con dos llenos: se explica el pasado y no se pide nada.
    assert.match(await page.getByTestId('motivo-sin-dato').innerText(), /Ya lo tiene: tus próximos viajes se estiman solos/);
    assert.equal(await b('Anotar una carga').count(), 0, 'no se pide un dato que el carro ya tiene');
    await page.getByTestId('Litros estimados').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, '20b-rutas-motivo.png') });
    indice.push({ archivo: '20b-rutas-motivo.png', como: 'Rutas: las cifras sin estimar explican por qué y ofrecen «Anotar una carga»' });
    // C. Resto del recorrido: cada pantalla con datos, para la revisión final en el teléfono.
    for (const [ruta, nombre, como] of [
      ['/viaje?modo=manual&carroId=uno', 'viaje-manual', 'Rutas → registrar un viaje a mano'],
      ['/viaje?modo=ejemplo', 'viaje-ejemplo', 'Rutas → «Ver un ejemplo»'],
      ['/carro?id=uno', 'editar-carro', 'Ficha → editar el carro'],
      ['/acerca-datos', 'acerca-datos', 'Créditos y fuentes de los datos'],
      ['/ia', 'ia', 'Pestaña IA con un carro'],
    ]) {
      await page.goto(base + ruta);
      await foto(nombre, como);
    }
    // IA no es un callejón: el resumen para el mecánico se comparte desde ahí.
    await page.evaluate(() => { window.__compartido = null; });
    await b(/^Resumen para tu mecánico/).click();
    await page.waitForFunction(() => window.__compartido !== null);
    assert.match(await page.evaluate(() => window.__compartido), /Kilometraje del tablero/);
    // H19: un registro o un carro que ya no está en el garaje dice por qué y tiene salida: «Volver al garaje».
    for (const [ruta, aviso] of [
      ['/evento?carroId=uno&id=no-existe', 'Este registro ya no está en tu garaje.'],
      ['/aviso?carroId=no-existe', 'Este carro ya no está en tu garaje.'],
    ]) {
      await page.goto(base + ruta);
      await page.getByText(aviso, { exact: true }).waitFor();
      assert.equal(await b('Volver al garaje').count(), 1, `${ruta}: sale «Volver al garaje»`);
    }
    // H23: la pestaña IA no promete un dictado que todavía no existe; su bajada dice lo que ya puede hacer.
    await page.goto(base + '/ia');
    await page.getByText('Lo que tu garaje ya puede contarte.', { exact: true }).waitFor();
    assert.equal(await page.getByText(/Pronto podrás dictarle/).count(), 0, 'IA no promete el dictado');
    fs.writeFileSync(path.join(out, 'indice.json'), JSON.stringify(indice, null, 2));
    console.log(`Recorrido ${tema}: ${indice.length} piezas en ${out}`);
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'error.png') });
    fs.writeFileSync(path.join(out, 'indice.json'), JSON.stringify(indice, null, 2));
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
