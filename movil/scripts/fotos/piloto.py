"""Commons → selección humana → rembg/u2net → recursos y créditos locales."""
import argparse
import hashlib
import html
import json
import os
from pathlib import Path
import re
import subprocess
import time
import urllib.parse
import urllib.request
from urllib.error import HTTPError

MOVIL = Path(__file__).resolve().parents[2]
SALIDA = MOVIL.parent / "test-results"
CACHE = SALIDA / "fotos"
ASSETS = MOVIL / "assets/carros"
SELECCION = Path(__file__).with_name("seleccion.json")
API = "https://commons.wikimedia.org/w/api.php"
AGENTE = "GarageSpaceboardPilot/1.0 (https://github.com/angeldelbiondo/garage-spaceboard)"


def guardar(ruta, datos):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    temporal = ruta.with_suffix(".tmp")
    temporal.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporal.replace(ruta)


def descargar(url):
    assert urllib.parse.urlparse(url).hostname in {"commons.wikimedia.org", "upload.wikimedia.org", "thumb.wikimedia.org"}
    for intento in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENTE}), timeout=90) as r:
                return r.read()
        except HTTPError as error:
            if error.code < 500 or intento == 3:
                raise
            time.sleep(2 ** intento * 2)
        except Exception:
            if intento == 3:
                raise
            time.sleep(2 ** intento * 2)


def texto(valor):
    return html.unescape(re.sub(r"<[^>]*>", "", valor)).strip()


def licencia_valida(nombre, url):
    # Lista cerrada: no NC, ND, GFDL ni una licencia deducida del título.
    partes = re.fullmatch(r"CC (BY(?:-SA)?) (\d\.\d)", nombre)
    ruta = f"licenses/{partes[1].lower()}/{partes[2]}" if partes else {"CC0": "publicdomain/zero/1.0", "Public domain": "publicdomain/mark/1.0"}.get(nombre)
    return bool(ruta and url.rstrip("/") in [f"https://creativecommons.org/{ruta}", f"http://creativecommons.org/{ruta}"])


def clave(marca, modelo):
    return re.sub(r"[^a-z0-9]+", "-", f"{marca}-{modelo}".lower()).strip("-")


def buscar():
    seleccion = json.loads(SELECCION.read_text(encoding="utf-8"))
    catalogo = dict(json.loads((MOVIL / "src/datos/vehiculos.json").read_text(encoding="utf-8"))["marcas"])
    resultados = []
    for fila in seleccion:
        assert fila["modelo"] in [m[0] for m in catalogo[fila["marca"]]], fila
        consulta = fila.get("consulta") or f'"{fila["busqueda"]}" front'
        archivo = CACHE / f'{clave(fila["marca"], fila["modelo"])}-{hashlib.sha256(consulta.encode()).hexdigest()[:8]}.json'
        if archivo.exists():
            paginas = json.loads(archivo.read_text(encoding="utf-8"))
        else:
            params = dict(action="query", format="json", generator="search", gsrsearch=consulta,
                          gsrnamespace=6, gsrlimit=24, prop="imageinfo", iiprop="url|extmetadata|size|sha1", iiurlwidth=330,
                          iiextmetadatafilter="Artist|LicenseShortName|LicenseUrl|Restrictions|ImageDescription|Credit")
            respuesta = json.loads(descargar(API + "?" + urllib.parse.urlencode(params)))
            if "error" in respuesta:
                raise RuntimeError(respuesta["error"])
            paginas = list(respuesta.get("query", {}).get("pages", {}).values())
            guardar(archivo, paginas)
            time.sleep(1)
        fotos = []
        for pagina in paginas:
            info = pagina.get("imageinfo", [{}])[0]
            meta = {k: texto(v["value"]) for k, v in info.get("extmetadata", {}).items() if isinstance(v, dict) and isinstance(v.get("value"), str)}
            nombre, url = meta.get("LicenseShortName", ""), meta.get("LicenseUrl", "")
            if not licencia_valida(nombre, url) or not meta.get("Artist") or meta.get("Restrictions"):
                continue
            if info.get("width", 0) < 900 or info.get("width", 0) < info.get("height", 0):
                continue
            if not re.search(r"\.(jpe?g|png)$", pagina["title"], re.I):
                continue
            titulo = pagina["title"]
            anio = re.match(r"File:(20[0-2]\d)\b", titulo)
            puntuacion = (int(anio[1]) if anio else 2000) + (3 if re.search(r"front|side", titulo, re.I) else 0) - (20 if re.search(r"rear|interior|engine|crash|police|taxi", titulo, re.I) else 0)
            fotos.append(dict(titulo=titulo, autor=meta["Artist"], licencia=nombre, licenciaUrl=url,
                              ficha=info["descriptionurl"], original=info["url"], miniatura=info.get("thumburl", info["url"]),
                              sha1=info["sha1"], descripcion=meta.get("ImageDescription", ""), credito=meta.get("Credit", ""), puntos=puntuacion))
        fotos.sort(key=lambda f: -f["puntos"])
        resultados.append(dict(**fila, candidatos=fotos))
        print(f'{fila["marca"]} {fila["modelo"]}: {len(fotos)} candidatas', flush=True)
        guardar(REVISION / "candidatos.json", resultados)


def original(foto):
    ruta = CACHE / (hashlib.sha256(foto["original"].encode()).hexdigest()[:20] + ".jpg")
    if not ruta.exists():
        ruta.parent.mkdir(parents=True, exist_ok=True)
        datos = descargar(foto["original"])
        if hashlib.sha1(datos).hexdigest() != foto["sha1"]:
            raise ValueError(f'Cambió el original: {foto["titulo"]}')
        ruta.write_bytes(datos)
        time.sleep(0.5)
    if hashlib.sha1(ruta.read_bytes()).hexdigest() != foto["sha1"]:
        raise ValueError(f'Cambió el original: {foto["titulo"]}')
    return ruta


def candidatas():
    from PIL import Image, ImageDraw, ImageOps
    filas = json.loads((REVISION / "candidatos.json").read_text(encoding="utf-8"))
    for pagina in range(0, len(filas), 5):
        lote = filas[pagina:pagina + 5]
        hoja = Image.new("RGB", (1280, len(lote) * 230), "white")
        dibujo = ImageDraw.Draw(hoja)
        for j, fila in enumerate(lote):
            dibujo.text((8, j * 230 + 2), f'{pagina+j+1}. {fila["marca"]} {fila["modelo"]}', fill="black")
            for i, foto in enumerate(fila["candidatos"][:4]):
                ruta = CACHE / f'{hashlib.sha256(foto["miniatura"].encode()).hexdigest()[:20]}-mini.jpg'
                if not ruta.exists():
                    try:
                        ruta.write_bytes(descargar(foto["miniatura"]))
                        time.sleep(0.5)
                    except HTTPError as error:
                        if error.code == 429:
                            raise
                        dibujo.text((i * 320 + 5, j * 230 + 70), f'No disponible ({error.code})', fill="black")
                        continue
                im = ImageOps.contain(Image.open(ruta).convert("RGB"), (310, 175))
                hoja.paste(im, (i * 320 + 5, j * 230 + 24))
                dibujo.text((i * 320 + 5, j * 230 + 202), f'{i}: {foto["titulo"][5:49]}', fill="black")
        hoja.save(REVISION / f'candidatas-{pagina // 5 + 1:02}.jpg')


def procesar(solo, destino=ASSETS):
    from PIL import Image, ImageDraw, ImageStat
    os.environ["U2NET_HOME"] = str(SALIDA / "modelos-fotos")
    from rembg import new_session, remove
    session = new_session("u2net", providers=["CPUExecutionProvider"])
    for fila in json.loads(SELECCION.read_text(encoding="utf-8")):
        if not fila.get("foto") or solo and clave(fila["marca"], fila["modelo"]) not in solo:
            continue
        foto = fila["foto"]
        assert licencia_valida(foto["licencia"], foto["licenciaUrl"])
        im = Image.open(original(foto)).convert("RGB")
        im.thumbnail((1600, 1600))
        im = remove(im, session=session).convert("RGBA")
        # Umbral pequeño elimina el halo translúcido sin comerse los espejos.
        alpha = im.getchannel("A").point(lambda p: 0 if p < 18 else p)
        im.putalpha(alpha)
        caja = alpha.getbbox()
        if caja is None:
            raise ValueError(f'Sin contorno: {foto["titulo"]}')
        im = im.crop(caja)
        im.thumbnail((640, 640))
        if contornos := foto.get("quitarFondo"):
            alpha = im.getchannel("A")
            dibujo = ImageDraw.Draw(alpha)
            for contorno in contornos:
                dibujo.polygon([tuple(punto) for punto in contorno], fill=0)
            im.putalpha(alpha)
        if placa := foto.get("placa"):
            x1, y1, x2, y2 = placa
            assert 0 <= x1 < x2 <= im.width and 0 <= y1 < y2 <= im.height, placa
            zona = im.crop(placa)
            color = tuple(round(c) for c in ImageStat.Stat(zona.convert("RGB")).mean)
            anonima = Image.new("RGBA", zona.size, (*color, 255))
            anonima.putalpha(zona.getchannel("A"))
            im.paste(anonima, (x1, y1))
        destino.mkdir(parents=True, exist_ok=True)
        salida = destino / f'{clave(fila["marca"], fila["modelo"])}.webp'
        for calidad in [88, 80, 70, 60]:
            im.save(salida, "WEBP", quality=calidad, method=6, exact=True)
            if salida.stat().st_size < 150_000:
                break
        assert salida.stat().st_size < 150_000, salida
        print(f'{salida.name}: {salida.stat().st_size} bytes', flush=True)


def previsualizar(solo):
    from PIL import Image, ImageDraw, ImageOps
    recortes = REVISION / "recortes"
    procesar(solo, recortes)
    filas = [fila for fila in json.loads(SELECCION.read_text(encoding="utf-8")) if fila.get("foto")
             and (not solo or clave(fila["marca"], fila["modelo"]) in solo)]
    for pagina in range(0, len(filas), 5):
        lote = filas[pagina:pagina + 5]
        hoja = Image.new("RGB", (1200, len(lote) * 235), "#fafafa")
        dibujo = ImageDraw.Draw(hoja)
        for i, fila in enumerate(lote):
            y = i * 235
            foto = fila["foto"]
            rotulo = f'{fila["marca"]} {fila["modelo"]} · {foto["titulo"][5:]}'
            dibujo.text((10, y + 5), rotulo[:155], fill="#121212")
            with Image.open(original(foto)) as cruda, Image.open(recortes / f'{clave(fila["marca"], fila["modelo"])}.webp') as recorte:
                miniatura = ImageOps.contain(recorte, (376, 188))
                hoja.paste(ImageOps.contain(cruda.convert("RGB"), (376, 188)), (10, y + 26))
                dibujo.rectangle((800, y + 25, 1199, y + 227), fill="#151719")
                for x in (400, 800):
                    hoja.paste(miniatura, (x + (400 - miniatura.width) // 2, y + 31 + (188 - miniatura.height) // 2), miniatura)
        hoja.save(REVISION / f'recortes-{pagina // 5 + 1:02}.png')


def generar():
    from PIL import Image, ImageDraw, ImageOps, ImageFont
    filas = json.loads(SELECCION.read_text(encoding="utf-8"))
    creditos = []
    requires = []
    lineas = ["# Fotos de referencia de los modelos", "", "Fuente: Wikimedia Commons. No representan el carro de la persona ni garantizan su año, versión o color.", "",
              "Cada foto fue recortada (fondo eliminado) por Garage Spaceboard con rembg/u2net. Las derivadas CC BY-SA se distribuyen bajo la misma licencia y versión que su original. No se modifica la licencia de las demás obras.", ""]
    paletas = json.loads(subprocess.run(["node", "--input-type=module", "-e", "import {paletas} from './movil/src/tema.ts'; process.stdout.write(JSON.stringify(paletas));"], cwd=MOVIL.parent, check=True, capture_output=True, text=True).stdout)
    claro, oscuro = paletas["claro"], paletas["oscuro"]
    hoja = Image.new("RGB", (1280, ((len(filas) + 1) // 2) * 195), claro["fondo"])
    dibujo = ImageDraw.Draw(hoja)
    try:
        fuente = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)
    except OSError:
        fuente = ImageFont.load_default(size=15)
    for i, fila in enumerate(filas):
        x, y = i % 2 * 640, i // 2 * 195
        dibujo.rectangle((x + 320, y, x + 640, y + 195), fill=oscuro["fondo"])
        nombre = f'{i + 1}. {fila["marca"]} {fila["modelo"]}'
        for dx, color in [(0, claro["texto"]), (320, oscuro["texto"])]:
            dibujo.text((x + dx + 8, y + 5), nombre, fill=color, font=fuente)
        if not fila.get("foto"):
            for dx, color in [(0, claro["texto"]), (320, oscuro["texto"])]:
                dibujo.text((x + dx + 8, y + 80), "Sin foto: se usa ilustración", fill=color, font=fuente)
            continue
        foto = fila["foto"]
        archivo = f'{clave(fila["marca"], fila["modelo"])}.webp'
        ruta = ASSETS / archivo
        assert licencia_valida(foto["licencia"], foto["licenciaUrl"])
        im = Image.open(ruta)
        assert im.width <= 640 and im.mode == "RGBA" and im.getchannel("A").getextrema()[0] == 0 and ruta.stat().st_size < 150_000
        miniatura = ImageOps.contain(im, (300, 150))
        for dx in [0, 320]:
            hoja.paste(miniatura, (x + dx + (320 - miniatura.width) // 2, y + 32 + (150 - miniatura.height) // 2), miniatura)
        credito = {k: foto[k] for k in ["titulo", "autor", "licencia", "licenciaUrl", "ficha"]}
        if foto.get("placa"):
            credito["placaAnonimizada"] = True
        modificacion = "recortada (fondo eliminado) por Garage Spaceboard"
        if foto.get("placa"):
            modificacion += " y placa anonimizada"
        creditos.append(dict(marca=fila["marca"], modelo=fila["modelo"], archivo=archivo, **credito))
        requires.append(f'  "{archivo}": require("../../assets/carros/{archivo}"),')
        lineas.extend([f'## {fila["marca"]} {fila["modelo"]}', "", f'- Archivo: `{archivo}`', f'- Título: {foto["titulo"]}', f'- Autor: {foto["autor"]}',
                       f'- Licencia del original y del recorte: [{foto["licencia"]}]({foto["licenciaUrl"]})', f'- Ficha: [{foto["titulo"]}]({foto["ficha"]})',
                       f'- Modificación: {modificacion}.', ""])
    hoja.save(SALIDA / "fotos-contacto.png")
    (MOVIL / "src/datos/fotos-modelos.ts").write_text("// Generado por scripts/fotos/piloto.py generar.\nexport const fotosModelos = " + json.dumps(creditos, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (MOVIL / "src/datos/fotos-recursos.ts").write_text("// Generado por scripts/fotos/piloto.py generar; requires estáticos para Metro.\nexport const fotosRecursos: Record<string, number> = {\n" + "\n".join(requires) + "\n};\n", encoding="utf-8")
    (ASSETS / "CREDITOS.md").write_text("\n".join(lineas), encoding="utf-8")
    print(f'{len(creditos)}/{len(filas)} fotos; {sum((ASSETS / c["archivo"]).stat().st_size for c in creditos)} bytes', flush=True)


def comprobar():
    assert licencia_valida("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/")
    assert licencia_valida("CC0", "https://creativecommons.org/publicdomain/zero/1.0/")
    assert not licencia_valida("CC BY-NC 4.0", "https://creativecommons.org/licenses/by-nc/4.0/")
    assert not licencia_valida("CC BY 4.0", "https://example.com/")
    assert not licencia_valida("CC BY 4.0", "https://creativecommons.org/licenses/by-sa/4.0/")
    filas = json.loads(SELECCION.read_text(encoding="utf-8"))
    catalogo = dict(json.loads((MOVIL / "src/datos/vehiculos.json").read_text(encoding="utf-8"))["marcas"])
    assert filas and len({clave(f["marca"], f["modelo"]) for f in filas}) == len(filas)
    fotos = [f["foto"] for f in filas if f.get("foto")]
    assert len({f["sha1"] for f in fotos}) == len(fotos)
    for fila in filas:
        assert fila["modelo"] in [m[0] for m in catalogo[fila["marca"]]], fila
        assert fila.get("motivo"), fila
    for foto in fotos:
        assert licencia_valida(foto["licencia"], foto["licenciaUrl"]), foto
        assert re.fullmatch(r"[a-f0-9]{40}", foto["sha1"]), foto
        assert urllib.parse.urlparse(foto["ficha"]).hostname == "commons.wikimedia.org", foto
    print(f"Licencias y {len(filas)} claves únicas: OK")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paso", choices=["buscar", "candidatas", "previsualizar", "procesar", "generar", "comprobar"])
    parser.add_argument("--solo", nargs="*")
    parser.add_argument("--seleccion", type=Path, default=SELECCION)
    parser.add_argument("--revision", type=Path, default=CACHE)
    args = parser.parse_args()
    if args.paso in {"procesar", "generar"} and args.seleccion.resolve() != SELECCION.resolve():
        parser.error("Procesar y generar publican solo desde seleccion.json. Usa previsualizar para un borrador.")
    SELECCION, REVISION = args.seleccion, args.revision
    CACHE.mkdir(parents=True, exist_ok=True)
    if args.paso in {"procesar", "previsualizar"}:
        globals()[args.paso](args.solo)
    else:
        globals()[args.paso]()
