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

MOVIL = Path(__file__).resolve().parents[2]
SALIDA = MOVIL.parent / "test-results"
CACHE = SALIDA / "fotos"
ASSETS = MOVIL / "assets/carros"
SELECCION = Path(__file__).with_name("seleccion.json")
API = "https://commons.wikimedia.org/w/api.php"
AGENTE = "GarageSpaceboardPilot/1.0 (https://github.com/angeldelbiondo/garage-spaceboard)"


def guardar(ruta, datos):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def descargar(url):
    assert urllib.parse.urlparse(url).hostname in {"commons.wikimedia.org", "upload.wikimedia.org", "thumb.wikimedia.org"}
    for intento in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENTE}), timeout=90) as r:
                return r.read()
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
        consulta = fila.get("consulta", f'"{fila["busqueda"]}" front')
        archivo = CACHE / f'{clave(fila["marca"], fila["modelo"])}-{hashlib.sha256(consulta.encode()).hexdigest()[:8]}.json'
        if archivo.exists():
            paginas = json.loads(archivo.read_text(encoding="utf-8"))
        else:
            params = dict(action="query", format="json", generator="search", gsrsearch=consulta,
                          gsrnamespace=6, gsrlimit=30, prop="imageinfo", iiprop="url|extmetadata|size|sha1", iiurlwidth=1280)
            respuesta = json.loads(descargar(API + "?" + urllib.parse.urlencode(params)))
            if "error" in respuesta:
                raise RuntimeError(respuesta["error"])
            paginas = list(respuesta.get("query", {}).get("pages", {}).values())
            guardar(archivo, paginas)
            time.sleep(0.4)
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
    guardar(CACHE / "candidatos.json", resultados)


def original(foto):
    ruta = CACHE / (hashlib.sha256(foto["original"].encode()).hexdigest()[:20] + ".jpg")
    if not ruta.exists():
        ruta.parent.mkdir(parents=True, exist_ok=True)
        ruta.write_bytes(descargar(foto["original"]))
    if foto.get("sha1") and hashlib.sha1(ruta.read_bytes()).hexdigest() != foto["sha1"]:
        raise ValueError(f'Cambió el original: {foto["titulo"]}')
    return ruta


def candidatas():
    from PIL import Image, ImageDraw, ImageOps
    filas = json.loads((CACHE / "candidatos.json").read_text(encoding="utf-8"))
    for pagina in range(0, len(filas), 5):
        hoja = Image.new("RGB", (1280, 5 * 230), "white")
        dibujo = ImageDraw.Draw(hoja)
        for j, fila in enumerate(filas[pagina:pagina + 5]):
            dibujo.text((8, j * 230 + 2), f'{pagina+j+1}. {fila["marca"]} {fila["modelo"]}', fill="black")
            for i, foto in enumerate(fila["candidatos"][:4]):
                ruta = CACHE / f'{hashlib.sha256(foto["miniatura"].encode()).hexdigest()[:20]}-mini.jpg'
                if not ruta.exists():
                    ruta.write_bytes(descargar(foto["miniatura"]))
                im = ImageOps.contain(Image.open(ruta).convert("RGB"), (310, 175))
                hoja.paste(im, (i * 320 + 5, j * 230 + 24))
                dibujo.text((i * 320 + 5, j * 230 + 202), f'{i}: {foto["titulo"][5:49]}', fill="black")
        hoja.save(CACHE / f'candidatas-{pagina // 5 + 1}.jpg')


def procesar(solo):
    from PIL import Image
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
        ASSETS.mkdir(parents=True, exist_ok=True)
        salida = ASSETS / f'{clave(fila["marca"], fila["modelo"])}.webp'
        for calidad in [88, 80, 70, 60]:
            im.save(salida, "WEBP", quality=calidad, method=6, exact=True)
            if salida.stat().st_size < 150_000:
                break
        assert salida.stat().st_size < 150_000, salida
        print(f'{salida.name}: {salida.stat().st_size} bytes', flush=True)


def generar():
    from PIL import Image, ImageDraw, ImageOps, ImageFont
    filas = json.loads(SELECCION.read_text(encoding="utf-8"))
    creditos = []
    requires = []
    lineas = ["# Fotos de referencia de los modelos", "", "Fuente: Wikimedia Commons. No representan el carro de la persona ni garantizan su año, versión o color.", "",
              "Cada foto fue recortada (fondo eliminado) por Garage Spaceboard con rembg/u2net. Las derivadas CC BY-SA se distribuyen bajo la misma licencia y versión que su original. No se modifica la licencia de las demás obras.", ""]
    paletas = json.loads(subprocess.run(["node", "--input-type=module", "-e", "import {paletas} from './movil/src/tema.ts'; process.stdout.write(JSON.stringify(paletas));"], cwd=MOVIL.parent, check=True, capture_output=True, text=True).stdout)
    claro, oscuro = paletas["claro"], paletas["oscuro"]
    hoja = Image.new("RGB", (1280, 15 * 195), claro["fondo"])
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
        creditos.append(dict(marca=fila["marca"], modelo=fila["modelo"], archivo=archivo, **credito))
        requires.append(f'  "{archivo}": require("../../assets/carros/{archivo}"),')
        lineas.extend([f'## {fila["marca"]} {fila["modelo"]}', "", f'- Archivo: `{archivo}`', f'- Título: {foto["titulo"]}', f'- Autor: {foto["autor"]}',
                       f'- Licencia del original y del recorte: [{foto["licencia"]}]({foto["licenciaUrl"]})', f'- Ficha: [{foto["titulo"]}]({foto["ficha"]})',
                       '- Modificación: recortada (fondo eliminado) por Garage Spaceboard.', ""])
    hoja.save(SALIDA / "fotos-contacto.png")
    (MOVIL / "src/datos/fotos-modelos.ts").write_text("// Generado por scripts/fotos/piloto.py generar.\nexport const fotosModelos = " + json.dumps(creditos, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (MOVIL / "src/datos/fotos-recursos.ts").write_text("// Generado por scripts/fotos/piloto.py generar; requires estáticos para Metro.\nexport const fotosRecursos: Record<string, number> = {\n" + "\n".join(requires) + "\n};\n", encoding="utf-8")
    (ASSETS / "CREDITOS.md").write_text("\n".join(lineas), encoding="utf-8")
    print(f'{len(creditos)}/30 fotos; {sum((ASSETS / c["archivo"]).stat().st_size for c in creditos)} bytes', flush=True)


def comprobar():
    assert licencia_valida("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/")
    assert licencia_valida("CC0", "https://creativecommons.org/publicdomain/zero/1.0/")
    assert not licencia_valida("CC BY-NC 4.0", "https://creativecommons.org/licenses/by-nc/4.0/")
    assert not licencia_valida("CC BY 4.0", "https://example.com/")
    assert not licencia_valida("CC BY 4.0", "https://creativecommons.org/licenses/by-sa/4.0/")
    filas = json.loads(SELECCION.read_text(encoding="utf-8"))
    assert len(filas) == 30 and len({clave(f["marca"], f["modelo"]) for f in filas}) == 30
    print("Licencias y 30 claves únicas: OK")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paso", choices=["buscar", "candidatas", "procesar", "generar", "comprobar"])
    parser.add_argument("--solo", nargs="*")
    args = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    if args.paso == "procesar":
        procesar(args.solo)
    else:
        globals()[args.paso]()
