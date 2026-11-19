import { Inflate, Zip, ZipDeflate, ZipPassThrough, strFromU8, strToU8 } from "fflate";

export type Fuente = { tamano: number; leer: (inicio: number, cantidad: number) => Promise<Uint8Array>; cerrar: () => void };
export type Destino = { escribir: (trozo: Uint8Array) => Promise<void>; cerrar: () => Promise<void>; abortar: () => Promise<void> };
export type Almacen = { abrir: (ruta: string) => Promise<Fuente>; crear: (ruta: string) => Promise<Destino>; borrar: (ruta: string) => Promise<void> };
export const nombreFoto = /^[a-f0-9-]{36}\.(jpg|png|webp|heic|gif|avif)$/i;
const bloque = 64 * 1024;
const maxJson = 32 * 1024 * 1024;
export class ErrorCopia extends Error {
  tipo: "ajena" | "nueva" | "danada" | "limite";
  constructor(tipo: ErrorCopia["tipo"]) {
    super({ ajena: "Este archivo no es una copia de Garage Spaceboard.",
      nueva: "Esta copia viene de una versión más nueva. Actualiza la app y vuelve a intentar.",
      danada: "No pudimos leer esta copia. Tus datos siguen igual.",
      limite: "Esta copia supera el límite: 2 GB en total, 9,999 fotos, 25 MB por foto o 32 MB de datos. Tus datos siguen igual." }[tipo]);
    this.tipo = tipo;
  }
}
const danada = () => { throw new ErrorCopia("danada"); };

export async function copiar(almacen: Almacen, desde: string, hasta: string) {
  const fuente = await almacen.abrir(desde);
  let destino: Destino | undefined;
  try {
    destino = await almacen.crear(hasta);
    for (let i = 0; i < fuente.tamano; i += bloque) await destino.escribir(await fuente.leer(i, Math.min(bloque, fuente.tamano - i)));
    await destino.cerrar();
  } catch (e) { await destino?.abortar().catch(() => {}); throw e; }
  finally { fuente.cerrar(); }
}

export async function guardarZip(almacen: Almacen, ruta: string, datos: unknown, fotos: string[]) {
  if (fotos.length > 9999) throw new ErrorCopia("limite");
  const json = strToU8(JSON.stringify(datos));
  if (json.length > maxJson) throw new ErrorCopia("limite");
  const destino = await almacen.crear(ruta);
  let pendientes: Uint8Array[] = [], total = 0, totalFuente = json.length;
  const zip = new Zip((error, trozo) => {
    if (error) throw error;
    total += trozo.length;
    if (total > 2_000_000_000) throw new ErrorCopia("limite");
    pendientes.push(trozo);
  });
  const vaciar = async () => { for (const trozo of pendientes) await destino.escribir(trozo); pendientes = []; };
  try {
    const entrada = new ZipDeflate("datos.json", { level: 6 });
    zip.add(entrada); entrada.push(json, true); await vaciar();
    for (const foto of fotos) {
      const fuente = await almacen.abrir(`garaje-fotos/${foto}`);
      try {
        if (fuente.tamano < 1 || fuente.tamano > 25_000_000) throw new ErrorCopia("limite");
        totalFuente += fuente.tamano;
        if (totalFuente > 2_000_000_000) throw new ErrorCopia("limite");
        const archivo = new ZipPassThrough(`fotos/${foto}`);
        zip.add(archivo);
        for (let i = 0; i < fuente.tamano; i += bloque) {
          const trozo = await fuente.leer(i, Math.min(bloque, fuente.tamano - i));
          if (trozo.length !== Math.min(bloque, fuente.tamano - i)) throw new Error("Foto incompleta");
          archivo.push(trozo, i + trozo.length === fuente.tamano); await vaciar();
        }
      } finally { fuente.cerrar(); }
    }
    zip.end(); await vaciar(); await destino.cerrar();
  } catch (e) { zip.terminate(); await destino.abortar().catch(() => {}); throw e; }
}

type Entrada = { nombre: string; crc: number; comprimido: number; tamano: number; metodo: number; inicio: number };
const vista = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

// fflate no verifica CRC al leer ZIP. Leemos el directorio ZIP32 y comprobamos cada entrada antes de tocar SQLite.
async function entradas(f: Fuente) {
  if (f.tamano < 22) throw new ErrorCopia("ajena");
  if (f.tamano > 2_000_000_000) throw new ErrorCopia("limite");
  const cola = await f.leer(Math.max(0, f.tamano - 65557), Math.min(f.tamano, 65557));
  const v = vista(cola);
  let fin = cola.length - 22;
  while (fin >= 0 && (v.getUint32(fin, true) !== 0x06054b50 || fin + 22 + v.getUint16(fin + 20, true) !== cola.length)) fin--;
  if (fin < 0) return danada();
  if (v.getUint16(fin + 4, true) || v.getUint16(fin + 6, true) || v.getUint16(fin + 8, true) !== v.getUint16(fin + 10, true)) return danada();
  const cantidad = v.getUint16(fin + 10, true), longitud = v.getUint32(fin + 12, true), inicio = v.getUint32(fin + 16, true);
  if (inicio + longitud !== f.tamano - cola.length + fin || cantidad > 10000) return danada();
  const lista: Entrada[] = [], nombres = new Set<string>();
  let cursor = inicio;
  for (let i = 0; i < cantidad; i++) {
    const h = vista(await f.leer(cursor, 46));
    if (h.byteLength !== 46 || h.getUint32(0, true) !== 0x02014b50 || h.getUint16(8, true) & 1 || h.getUint16(34, true)) return danada();
    const n = h.getUint16(28, true), extra = h.getUint16(30, true), comentario = h.getUint16(32, true);
    if (n < 1 || n > 128 || cursor + 46 + n + extra + comentario > inicio + longitud) return danada();
    const nombre = strFromU8(await f.leer(cursor + 46, n));
    if (nombres.has(nombre) || (nombre !== "datos.json" && !(nombre.startsWith("fotos/") && nombreFoto.test(nombre.slice(6))))) return danada();
    nombres.add(nombre);
    const entrada = { nombre, crc: h.getUint32(16, true), comprimido: h.getUint32(20, true), tamano: h.getUint32(24, true), metodo: h.getUint16(10, true), inicio: h.getUint32(42, true) };
    if (entrada.tamano > (nombre === "datos.json" ? maxJson : 25_000_000)) throw new ErrorCopia("limite");
    if (![0, 8].includes(entrada.metodo) || entrada.inicio + 30 + entrada.comprimido > inicio || entrada.tamano === 0) return danada();
    lista.push(entrada); cursor += 46 + n + extra + comentario;
  }
  if (cursor !== inicio + longitud) return danada();
  if (lista.reduce((n, e) => n + e.tamano, 0) > 2_000_000_000) throw new ErrorCopia("limite");
  if (!nombres.has("datos.json")) throw new ErrorCopia("ajena");
  return lista;
}

export async function leerZip(f: Fuente, almacen: Almacen, carpeta: string) {
  try {
    const lista = await entradas(f);
    let json = "";
    for (const entrada of lista) {
      const h = vista(await f.leer(entrada.inicio, 30));
      if (h.byteLength !== 30 || h.getUint32(0, true) !== 0x04034b50 || h.getUint16(6, true) & 1 || h.getUint16(8, true) !== entrada.metodo) return danada();
      const n = h.getUint16(26, true), extra = h.getUint16(28, true);
      if (strFromU8(await f.leer(entrada.inicio + 30, n)) !== entrada.nombre) return danada();
      const inicio = entrada.inicio + 30 + n + extra;
      let pendientes: Uint8Array[] = [], tamano = 0;
      const crc = new ZipPassThrough(entrada.nombre); crc.ondata = () => {};
      const recibir = (trozo: Uint8Array, final: boolean) => {
        tamano += trozo.length;
        if (tamano > entrada.tamano) return danada();
        crc.push(trozo, final); pendientes.push(trozo);
      };
      const inflate = entrada.metodo === 8 ? new Inflate(recibir) : null;
      const destino = entrada.nombre === "datos.json" ? undefined : await almacen.crear(`${carpeta}/${entrada.nombre}`);
      const texto: Uint8Array[] = [];
      const vaciar = async () => {
        for (const parte of pendientes) { if (destino) await destino.escribir(parte); else texto.push(parte); }
        pendientes = [];
      };
      try {
        for (let i = 0; i < entrada.comprimido; i += bloque) {
          const trozo = await f.leer(inicio + i, Math.min(bloque, entrada.comprimido - i));
          if (!trozo.length) return danada();
          const final = i + trozo.length === entrada.comprimido;
          if (inflate) {
            // 1 KiB comprimido limita la expansión previa al callback a aproximadamente 1 MiB.
            for (let j = 0; j < trozo.length; j += 1024) {
              inflate.push(trozo.subarray(j, j + 1024), final && j + 1024 >= trozo.length); await vaciar();
            }
          } else { recibir(trozo, final); await vaciar(); }
        }
        if (tamano !== entrada.tamano || (crc.crc >>> 0) !== entrada.crc) return danada();
        if (destino) await destino.cerrar();
        else { const bytes = new Uint8Array(tamano); let i = 0; for (const p of texto) { bytes.set(p, i); i += p.length; } json = strFromU8(bytes); }
      } catch (e) { await destino?.abortar().catch(() => {}); throw e; }
    }
    return { json, fotos: lista.filter(e => e.nombre.startsWith("fotos/")).map(e => e.nombre.slice(6)) };
  } catch (e) { if (e instanceof ErrorCopia) throw e; throw new ErrorCopia("danada"); }
  finally { f.cerrar(); }
}
