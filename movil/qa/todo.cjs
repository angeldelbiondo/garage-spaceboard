/* global __dirname */
// Regresión visual completa: corre todos los recorridos QA contra Metro (QA_BASE_URL) y para en el primero que falle.
// Existe porque dos veces se hizo commit con solo una parte de la regresión y un QA viejo se rompió después (2026-12-11 y 12-13).
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const tema = process.argv[2] || 'light';
// copias, consumo, fotos y pinturas no reciben tema: su primer argumento es la carpeta de salida.
const recorridos = ['recorrido', 'carga-rapida', 'rutas-semanal', 'rutas', 'historial', 'servicio-estimado', 'copias', 'consumo', 'fotos', 'pinturas'];
const inicio = Date.now();
for (const nombre of recorridos) {
  const args = [path.join(__dirname, `${nombre}.cjs`), ...(['copias', 'consumo', 'fotos', 'pinturas'].includes(nombre) ? [] : [tema])];
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', env: process.env });
  const ultima = (r.stdout || '').trim().split('\n').pop();
  if (r.status !== 0) {
    console.error(`✗ ${nombre}\n${(r.stderr || r.stdout || '').split('\n').filter(l => !/^\s+at /.test(l)).slice(0, 12).join('\n')}`);
    process.exit(1);
  }
  console.log(`✓ ${nombre}: ${ultima}`);
}
console.log(`QA completa ${tema}: ${recorridos.length} recorridos en ${Math.round((Date.now() - inicio) / 1000)} s.`);
