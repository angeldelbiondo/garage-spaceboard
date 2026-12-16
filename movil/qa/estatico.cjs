/* global __dirname */
// Regresión visual sin Metro: exporta la web a movil/dist, la sirve con servidor-estatico.cjs y corre qa/todo.cjs contra ella.
// Igual en local y en el CI (job qa). Uso desde movil/: npm run qa:estatico [light|dark]. PORT por defecto 8790.
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
const { iniciar, PUERTO_POR_DEFECTO } = require('./servidor-estatico.cjs');

const movil = path.join(__dirname, '..');

function exportarWeb() {
  // En Windows npx es un .cmd: sin shell Node no puede ejecutarlo.
  const r = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist'], {
    cwd: movil,
    stdio: 'inherit',
    shell: true,
  });
  if (r.status !== 0) throw new Error(`expo export --platform web falló (código ${r.status ?? r.signal})`);
}

// Asíncrono a propósito: con spawnSync el servidor de este proceso no atendería a Chromium y los recorridos se colgarían.
function correrRegresion(urlBase) {
  return new Promise((resolver) => {
    const hijo = spawn(process.execPath, [path.join(__dirname, 'todo.cjs'), ...process.argv.slice(2)], {
      env: { ...process.env, QA_BASE_URL: urlBase },
      stdio: 'inherit',
    });
    hijo.on('exit', (codigo, senal) => resolver(codigo ?? (senal ? 1 : 0)));
  });
}

(async () => {
  exportarWeb();
  const puerto = Number(process.env.PORT) || PUERTO_POR_DEFECTO;
  const servidor = await iniciar(puerto);
  let codigo = 1;
  try {
    const urlBase = `http://127.0.0.1:${puerto}`;
    const respuesta = await fetch(`${urlBase}/`);
    if (!respuesta.ok) throw new Error(`El servidor estático respondió ${respuesta.status} en ${urlBase}/`);
    codigo = await correrRegresion(urlBase);
  } finally {
    servidor.closeAllConnections();
    await new Promise((resolver) => servidor.close(resolver));
  }
  process.exitCode = codigo;
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
