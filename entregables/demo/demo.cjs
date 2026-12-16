/* Demo guiada de Garage Spaceboard: la app (build de main) dentro de un iPhone, con cursor visible, 3 minutos.
 * Sin internet ni Metro. Uso: doble clic en «Demo Garage Spaceboard.cmd» o `node demo.cjs`. */
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { chromium } = require(path.join(__dirname, '..', '..', 'movil', 'qa', 'node_modules', 'playwright'));

const PUERTO = 8796;
const { unzipSync, strFromU8 } = require(path.join(__dirname, '..', '..', 'movil', 'node_modules', 'fflate'));
// Gasto por mes (cargas y servicios) calculado de la misma copia que se restaura.
const gastoPorMes = () => {
  const { tablas } = JSON.parse(strFromU8(unzipSync(fs.readFileSync(path.join(__dirname, 'copia-demo.zip')))['datos.json']));
  const meses = new Map();
  for (const e of tablas.eventos) if (e.costo_centavos) meses.set(e.fecha.slice(0, 7), (meses.get(e.fecha.slice(0, 7)) ?? 0) + e.costo_centavos / 100);
  const nombres = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return [...meses].sort().slice(-7).map(([m, v]) => [nombres[Number(m.slice(5)) - 1], Math.round(v)]);
};
const base = `http://127.0.0.1:${PUERTO}`;
const capturas = process.env.DEMO_CAPTURAS; // modo de prueba: captura cada paso y cierra solo
const espera = ms => new Promise(r => setTimeout(r, ms));
// Segundos de cada escena. Suman 180: las vistas principales duran más.
const ESCENAS = { garaje: 32, consumo: 13, ficha: 22, aviso: 20, combustible: 26, mantenimiento: 24, recordatorios: 13, rutas: 29, ia: 16, vision: 14, cierre: 7 };
const TOTAL = Object.values(ESCENAS).reduce((a, b) => a + b, 0);

(async () => {
  fs.copyFileSync(path.join(__dirname, 'marco.html'), path.join(__dirname, 'dist', 'marco.html'));
  const servidor = spawn(process.execPath, [path.join(__dirname, 'servidor', 'servidor-estatico.cjs')], { env: { ...process.env, PORT: String(PUERTO) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch { /* aún arranca */ } await espera(200); }

  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--start-maximized'] });
  const page = await browser.newPage(capturas ? { viewport: { width: 1280, height: 900 }, colorScheme: 'dark', timezoneId: 'America/Panama' } : { viewport: null, colorScheme: 'dark', timezoneId: 'America/Panama' });
  await page.addInitScript(() => { window.__compartido = null; navigator.share = async d => { window.__compartido = d.text ?? d.message ?? ''; }; });
  await page.goto(`${base}/marco.html`);
  const app = () => page.frame('app');
  const b = name => app().getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
  const texto = t => app().getByText(t).filter({ visible: true }).first();

  const poner = (id, valor) => page.evaluate(([i, v]) => { document.getElementById(i).textContent = v; }, [id, valor]);
  const decir = async (titulo, detalle) => { await poner('titulo', titulo); await poner('texto', detalle); };
  const centro = async loc => { const c = await loc.boundingBox(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 }; };
  const cursor = async ({ x, y }) => { await page.evaluate(([x, y]) => { const c = document.getElementById('cursor'); c.style.left = x + 'px'; c.style.top = y + 'px'; }, [x, y]); await espera(750); };
  const senalar = async (loc, ms = 1800) => { await loc.waitFor({ timeout: 8000 }); await loc.scrollIntoViewIfNeeded(); await cursor(await centro(loc)); await espera(ms); };
  const pulso = ({ x, y }) => page.evaluate(([x, y]) => { const c = document.getElementById('cursor'); c.classList.add('toca'); setTimeout(() => c.classList.remove('toca'), 180); const p = document.createElement('div'); p.className = 'pulso'; p.style.left = x + 'px'; p.style.top = y + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 800); }, [x, y]);
  const tocar = async (loc, ms = 1000) => { await senalar(loc, 250); await pulso(await centro(loc)); await loc.click({ timeout: 8000 }); await espera(ms); };
  // Se enfoca en vez de hacer clic: en la web la casilla de costo queda en parte bajo el botón «×».
  const escribir = async (loc, valor) => { await senalar(loc, 200); const p = await centro(loc); await pulso({ x: p.x - 15, y: p.y }); await loc.focus(); await loc.fill(''); await loc.pressSequentially(valor, { delay: 220 }); await espera(700); };
  const bajar = async (dy, veces) => { const p = await centro(page.locator('#pantalla')); await cursor(p); await page.mouse.move(p.x, p.y); for (let i = 0; i < veces; i++) { await page.mouse.wheel(0, dy); await espera(650); } };
  const ir = async ruta => { await app().goto(base + ruta); await app().waitForLoadState('networkidle'); await app().addStyleTag({ content: 'input{min-width:0!important}' }); await espera(900); };

  // La historia de ejemplo se carga detrás de la portada, antes de que corra el reloj.
  await app().waitForLoadState('networkidle');
  await b(/^Tus datos/).click();
  const selector = page.waitForEvent('filechooser');
  await b('Restaurar una copia').click();
  await (await selector).setFiles(path.join(__dirname, 'copia-demo.zip'));
  await b('Reemplazar').click();
  await texto(/^Listo\. Volviste a la copia del/).waitFor({ timeout: 15000 });
  await app().goto(base + '/'); await app().waitForLoadState('networkidle'); await espera(1200);
  await page.evaluate(() => { const p = document.getElementById('portada'); p.style.opacity = '0'; setTimeout(() => p.remove(), 900); });

  const inicio = Date.now();
  let acumulado = 0, n = 0;
  const reloj = setInterval(() => {
    const s = Math.min(TOTAL, Math.round((Date.now() - inicio) / 1000));
    page.evaluate(([s, t]) => { document.querySelector('#barra i').style.width = (100 * s / t) + '%'; const f = x => Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); document.getElementById('reloj').textContent = f(s) + ' / ' + f(t); }, [s, TOTAL]).catch(() => {});
  }, 1000);
  // Cada escena dura su tiempo exacto: lo que sobra se espera; si un paso falla, se avisa y se sigue.
  const escena = async (nombre, fn) => {
    n++; acumulado += ESCENAS[nombre];
    await poner('paso', `Paso ${n} de ${Object.keys(ESCENAS).length}`);
    try { await fn(); } catch (e) { console.error(`(se saltó «${nombre}»: ${e.message.split('\n').slice(0, capturas ? 14 : 1).join(' | ')})`); }
    const resta = inicio + acumulado * 1000 - Date.now();
    if (capturas) console.log(`${nombre}: holgura ${(resta / 1000).toFixed(1)} s`);
    await espera(Math.max(0, resta - 300));
    if (capturas) await page.screenshot({ path: path.join(capturas, `${String(n).padStart(2, '0')}-${nombre}.png`) });
  };

  try {
    await escena('garaje', async () => {
      await ir('/');
      await decir('Mi garaje, de un vistazo', 'Tu carro y las cuatro cifras que importan.');
      await espera(3500);
      await decir('Kilometraje', 'Se estima sumando tus viajes a la última lectura del tablero, y siempre dice que es estimado.');
      await senalar(b(/^Kilometraje actual/), 3800);
      await decir('Próximo servicio', 'Cuánto falta para el cambio de aceite, en km o en días.');
      await senalar(app().getByTestId('panel-garaje').getByText('Próximo servicio'), 3200);
      await decir('Gasto y consumo', 'Lo gastado este mes y los L/100 km medidos entre tanques llenos.');
      await senalar(b(/^Gasto del mes/), 2000); await senalar(b(/^Consumo/), 2000);
      await decir('Línea de tiempo', 'Cada carga, servicio y lectura con fecha, kilometraje y monto.');
      await bajar(230, 5); await espera(2200); await bajar(-400, 4);
    });
    await escena('consumo', async () => {
      await decir('¿De dónde sale cada cifra?', 'Tocas una tarjeta y ves el cálculo y sus fuentes.');
      await page.evaluate(datos => {
        const tope = Math.max(...datos.map(d => d[1]));
        const caja = document.createElement('div'); caja.id = 'grafica';
        caja.style.cssText = 'margin-top:14px;display:flex;align-items:flex-end;gap:12px;height:230px';
        for (const [mes, valor] of datos) {
          const col = document.createElement('div'); col.style.cssText = 'flex:1;text-align:center;font-size:13px;color:#A3A6AC';
          const num = document.createElement('div'); num.textContent = '$' + valor;
          const barra = document.createElement('div'); barra.style.cssText = 'margin:4px 0;border-radius:6px;background:#4FD39B;height:0;transition:height 1.4s ease';
          const nombre = document.createElement('div'); nombre.textContent = mes;
          col.append(num, barra, nombre); caja.append(col);
          setTimeout(() => { barra.style.height = Math.round(170 * valor / tope) + 'px'; }, 80);
        }
        document.getElementById('texto').style.minHeight = '0';
        const titulo = document.createElement('div'); titulo.textContent = 'Gasto por mes (cargas y servicios)'; titulo.style.cssText = 'margin-top:18px;font-size:14px;color:#A3A6AC';
        document.getElementById('texto').after(titulo, caja); titulo.id = 'grafica-titulo';
      }, gastoPorMes());
      await tocar(b(/^Consumo/), 3500);
      await bajar(220, 3);
    });
    await escena('ficha', async () => {
      await page.evaluate(() => { document.getElementById('grafica')?.remove(); document.getElementById('grafica-titulo')?.remove(); });
      await decir('La Ficha del carro', 'Foto de referencia, kilometraje, servicio y gasto en una sola pantalla.');
      await ir('/ficha?carroId=corolla'); await espera(4500);
      await decir('Datos y especificaciones', 'Motor, transmisión, color y consumo medido. La foto se puede pintar o cambiar por la tuya.');
      await bajar(170, 4); await espera(4000);
      await decir('Historial y hoja de vida', 'Últimos registros y «Compartir hoja de vida» para el mecánico o quien compre el carro.');
      await bajar(230, 4);
    });
    await escena('aviso', async () => {
      await ir('/');
      const avisar = async (icono, titulo, cuerpo) => {
        await page.evaluate(([i, t, c]) => { const a = document.getElementById('aviso'); a.querySelector('.ico').textContent = i; a.querySelector('b').innerHTML = ''; a.querySelector('b').append(t + ' '); const e = document.createElement('em'); e.textContent = 'ahora'; a.querySelector('b').append(e); a.querySelector('span').textContent = c; a.classList.add('visible'); }, [icono, titulo, cuerpo]);
        await espera(5500);
        const aviso = page.locator('#aviso');
        await cursor(await centro(aviso)); await pulso(await centro(aviso)); await espera(400);
        await page.evaluate(() => document.getElementById('aviso').classList.remove('visible'));
        await espera(900);
      };
      await decir('Se acerca un servicio', 'Con los km que has recorrido, el teléfono avisa antes de que te toque el cambio de aceite.');
      await espera(1000);
      await avisar('🔧', 'Se acerca tu cambio de aceite', 'Faltan ≈ 414 km (estimado) para los 45,520 km. Agenda tu visita al taller.');
      await decir('¿Ya echaste combustible? (lo que viene)', 'Cuando los km recorridos se acercan a lo que te rinde un tanque, el teléfono te pregunta.');
      await avisar('⛽', '¿Ya echaste combustible?', 'Llevas ≈ 540 km desde tu último tanque lleno y sueles llegar a 600. Anótalo en un toque.');
    });
    await escena('combustible', async () => {
      await ir('/');
      await decir('Registrar en dos toques', 'Lo que más se repite es cargar gasolina. Botón «Registrar», siempre a mano.');
      await espera(2000);
      await tocar(b('Registrar'), 2200);
      await decir('Elige qué pasó', 'Combustible, mantenimiento, reparación, recordatorio o kilometraje.');
      await tocar(b('Combustible en Corolla'), 2500);
      await decir('Solo el monto', 'Lo demás es opcional. La app avisa si parece una carga repetida.');
      await escribir(app().getByLabel('¿Cuánto pagaste?').first(), '38.50');
      await tocar(b('Guardar'), 2500);
      await decir('Confirmado', 'Dice dónde quedó guardado y vuelves a tu garaje.');
      await tocar(b('Listo'), 1500);
    });
    await escena('mantenimiento', async () => {
      await decir('Un servicio con varios trabajos', 'Toca lo que te hicieron.');
      await ir('/evento?carroId=corolla&tipo=mantenimiento'); await espera(1000);
      await tocar(b('+ Cambio de aceite'), 900);
      await tocar(b('+ Filtro de aceite'), 900);
      await decir('Recuerda lo que pagaste', 'Muestra el precio de la última vez y suma los trabajos en vivo.');
      await escribir(app().getByLabel('Costo de Cambio de aceite en dólares (opcional)'), '45');
      await escribir(app().getByLabel('Costo de Filtro de aceite en dólares (opcional)'), '12');
      await senalar(texto(/^Suma de los trabajos/), 2000);
    });
    await escena('recordatorios', async () => {
      await decir('Recordatorios', 'Lo vencido primero, con lo que falta. Los avisos del teléfono nombran hechos reales, nunca «te extrañamos».');
      await ir('/recordatorios');
    });
    await escena('rutas', async () => {
      await decir('Rutas', 'Los viajes de la semana con su costo en combustible.');
      await ir('/rutas'); await espera(2500);
      await tocar(b('Ver mi semana en el mapa'), 800);
      await decir('Tu semana en el mapa', 'Día por día se dibuja por dónde anduviste, cuánto tardaste y cuánto te costó. (Recorridos de ejemplo.)');
      await app().getByText(/^Tu ruta más repetida/).waitFor({ timeout: 20000 });
      await espera(2500);
      await bajar(200, 3);
    });
    await escena('ia', async () => {
      await decir('Un resumen para tu mecánico', 'Con un toque se arma el texto para compartir. Desde la computadora, un asistente consulta la misma copia por MCP, solo lectura.');
      await ir('/ia');
      await tocar(b(/^Resumen para tu mecánico/), 800);
      await app().waitForFunction(() => window.__compartido !== null, null, { timeout: 8000 });
      await poner('compartido', await app().evaluate(() => window.__compartido));
      await page.evaluate(() => { document.getElementById('compartido').style.display = 'block'; document.getElementById('texto').style.minHeight = '0'; });
    });
    await escena('vision', async () => {
      await page.evaluate(() => { document.getElementById('compartido').style.display = 'none'; });
      await decir('Lo que viene: consumo afinado', 'Sensores del teléfono (aceleración y velocidad) + el motor de tu carro + el precio local del combustible = cuánto te cuesta de verdad cada viaje.');
      await page.evaluate(() => { const c = document.getElementById('chat'); c.style.display = 'flex'; c.innerHTML = '<h2>Tu garaje, conversando</h2><div class="nota">Concepto de una fase futura: todavía no está conectado dentro de la app. Hoy responde por MCP en la computadora.</div>'; });
      const msg = async (clase, t) => { await page.evaluate(([c, t]) => { const d = document.createElement('div'); d.className = 'msg ' + c; d.textContent = t; document.getElementById('chat').appendChild(d); }, [clase, t]); await espera(2300); };
      await msg('yo', '¿Cuándo le cambié el aceite?');
      await msg('app', 'El 25 jul 2026, a los 40,520 km. Pagaste $57.00.');
      await msg('yo', 'Anota que suena algo al frenar.');
      await msg('app', 'Anotado. Te lo recuerdo en tu próxima visita al mecánico.');
    });
    await escena('cierre', async () => {
      await page.evaluate(() => { document.getElementById('chat').style.display = 'none'; });
      await ir('/');
      await decir('Hecho por un equipo de agentes', 'Un humano dirige, los agentes construyen y critican, y las pruebas deciden. github.com/angeldelbiondo/garage-spaceboard');
    });
    clearInterval(reloj);
    console.log(`Recorrido completo en ${Math.round((Date.now() - inicio) / 1000)} s.`);
    if (!capturas) await page.waitForEvent('close', { timeout: 0 });
  } catch (e) {
    if (!/closed|Target/i.test(e.message)) console.error(e.message);
  } finally {
    clearInterval(reloj);
    await browser.close().catch(() => {});
    servidor.kill();
  }
})();
