/* global __dirname */
// Sirve movil/dist (salida de `expo export --platform web`) para la regresión visual sin Metro.
// Mismas cabeceras que metro.config.js (expo-sqlite necesita aislamiento de origen para SharedArrayBuffer/OPFS).
// Sin dependencias: node:http. Solo escucha en 127.0.0.1. Rutas sin extensión que no existen → index.html (expo-router).
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..', 'dist');
const PUERTO_POR_DEFECTO = 8790;
const CABECERAS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
};
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
};

function enviarTexto(res, codigo, texto) {
  res.writeHead(codigo, { ...CABECERAS, 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(texto);
}

// Devuelve la ruta del archivo servible (un archivo, o el index.html de una carpeta) o null.
async function archivoServible(ruta) {
  try {
    const info = await fs.promises.stat(ruta);
    if (info.isFile()) return ruta;
    if (info.isDirectory()) return archivoServible(path.join(ruta, 'index.html'));
  } catch {
    // No existe o no se puede leer: no es servible.
  }
  return null;
}

async function atender(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...CABECERAS, Allow: 'GET, HEAD' });
    return res.end();
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    return enviarTexto(res, 400, 'Ruta inválida');
  }

  // normalize con «/» delante descarta los «..» que subirían por encima de la raíz.
  const relativa = path.posix.normalize('/' + pathname).replace(/^\/+/, '');
  const destino = path.join(RAIZ, relativa);
  if (destino !== RAIZ && !destino.startsWith(RAIZ + path.sep)) {
    return enviarTexto(res, 403, 'Prohibido');
  }

  let archivo = await archivoServible(destino);
  if (!archivo) {
    if (path.posix.extname(pathname) !== '') return enviarTexto(res, 404, 'No encontrado');
    archivo = await archivoServible(path.join(RAIZ, 'index.html'));
    if (!archivo) return enviarTexto(res, 404, 'Falta dist/index.html: corre npx expo export --platform web');
  }

  const info = await fs.promises.stat(archivo);
  res.writeHead(200, {
    ...CABECERAS,
    'Content-Type': TIPOS[path.extname(archivo).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(archivo).pipe(res);
}

function crearServidor() {
  return http.createServer((req, res) => {
    atender(req, res).catch((error) => {
      console.error(`servidor-estatico: ${error.message}`);
      if (!res.headersSent) enviarTexto(res, 500, 'Error interno');
      else res.destroy();
    });
  });
}

// Promete el servidor ya escuchando en 127.0.0.1:<puerto>.
function iniciar(puerto = Number(process.env.PORT) || PUERTO_POR_DEFECTO) {
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    return Promise.reject(new Error(`PORT no es válido: ${puerto}`));
  }
  if (!fs.existsSync(path.join(RAIZ, 'index.html'))) {
    return Promise.reject(new Error(`Falta ${RAIZ}/index.html: corre npx expo export --platform web antes`));
  }
  const servidor = crearServidor();
  return new Promise((resolver, rechazar) => {
    servidor.once('error', rechazar);
    servidor.listen(puerto, '127.0.0.1', () => resolver(servidor));
  });
}

module.exports = { crearServidor, iniciar, RAIZ, PUERTO_POR_DEFECTO };

if (require.main === module) {
  iniciar().then((servidor) => {
    console.log(`Sirviendo ${RAIZ} en http://127.0.0.1:${servidor.address().port}`);
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
