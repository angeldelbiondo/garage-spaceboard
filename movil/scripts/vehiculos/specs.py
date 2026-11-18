"""Especificaciones globales de Wikipedia, CC BY-SA 4.0; no son versiones de Panamá.

Desde movil/: ../test-results/venv-fotos/Scripts/python.exe scripts/vehiculos/specs.py
La caché conserva la respuesta original (incluye revid). --offline no usa la red.
"""
import argparse
import hashlib
import html
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import mwparserfromhell as mw

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT.parent / "test-results/specs-cache"
UA = "GarageSpaceboardSpecsBot/1.0 (automobile infobox research; local catalog)"
API = "https://en.wikipedia.org/w/api.php"
FUENTE = "Wikipedia en inglés; adaptado de infoboxes por Garage Spaceboard; CC BY-SA 4.0; https://creativecommons.org/licenses/by-sa/4.0/"


def clave(texto):
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", texto).strip()


def limpiar(valor):
    """Render mínimo: conserva listas y unidades; nunca expande plantillas remotas."""
    codigo = mw.parse(str(valor))
    for nodo in list(codigo.nodes):
        if isinstance(nodo, mw.nodes.Comment):
            codigo.replace(nodo, "")
        elif isinstance(nodo, mw.nodes.Tag):
            tag = str(nodo.tag).lower()
            codigo.replace(nodo, "" if tag in ("ref", "gallery", "table") else "\n" if tag == "br" else ("\n" if tag == "li" else "") + limpiar(nodo.contents or ""))
        elif isinstance(nodo, mw.nodes.Wikilink):
            codigo.replace(nodo, limpiar(nodo.text if nodo.text is not None else nodo.title))
        elif isinstance(nodo, mw.nodes.Template):
            nombre = clave(str(nodo.name))
            args = [limpiar(p.value) for p in nodo.params if str(p.name).strip().isdigit()]
            if nombre in ("ubl", "unbulleted list", "plainlist", "plain list", "flatlist", "flat list", "bulleted list", "hlist"):
                texto = "\n".join(args)
            elif nombre in ("convert", "cvt", "cvt sigfig"):
                texto = " ".join(args[:2])
            elif nombre in ("nbsp", "nbs", "nobr", "nowrap", "small", "smaller", "abbr", "abbreviation", "ill", "lang"):
                texto = (args[-1] if nombre == "lang" else args[0]) if args else " "
            elif nombre in ("start date", "end date", "start date and age", "end date and age"):
                texto = args[0] if args else ""
            elif nombre in ("circa", "c"):
                texto = args[0] if args else ""
            else:
                texto = ""  # Las plantillas desconocidas se omiten; nunca se adivina su expansión.
            codigo.replace(nodo, texto)
    return html.unescape(str(codigo)).replace("'''", "").replace("''", "").replace("\xa0", " ")


def lineas(valor):
    return [re.sub(r"\s+", " ", s).strip(" *;:") for s in limpiar(valor).splitlines() if s.strip(" *;:")]


def combustible(texto):
    if re.search(r"hybrid|\bHEV\b|\bPHEV\b", texto, re.I):
        return "hibrido"
    if re.search(r"diesel|diésel", texto, re.I):
        return "diesel"
    if re.search(r"petrol|gasoline", texto, re.I):
        return "gasolina"
    if re.search(r"electric|\bEV\b|\bBEV\b", texto, re.I):
        return "electrico"
    return None


def codigo_motor(texto):
    codigos = re.finditer(r"(?<![\w.])(?=[A-Z\d-]*[A-Z])(?=[A-Z\d-]*\d)[A-Z\d]{2,12}(?:-[A-Z\d]{1,8})?\b(?!\.\d)", texto)
    return next((c[0] for c in codigos if not re.fullmatch(r"[IVWH](?:[2-9]|1[026])|\d+(?:WD|HP|KW|PS|NM|CC)|(?:12|24|48|72|400|800)V", c[0])), None)


def motores(valor):
    salida, contexto = [], None
    for linea in lineas(valor):
        # Dos unidades del mismo motor no son dos opciones; respetar los litros publicados.
        linea = re.sub(r"(\d[.,]\d+\s*L|\d\s+L)\s*\(\s*\d[\d, ]*\s*cc\s*\)", r"\1", linea, flags=re.I)
        fuel = combustible(linea)
        volumenes = list(re.finditer(r"(?<![\w.])([0-9][.,][0-9]{1,3}|[0-9](?=\s))\s*[- ]?(?:L\b|lit(?:re|er)s?\b)|(?<!\d)([1-9][\d, ]{2,5})\s*(?:cc\b|cm3\b)", linea, re.I))
        if volumenes and not fuel and re.search(r"\bLPG\b|\bCNG\b|hydrogen|natural gas", linea, re.I):
            continue
        if not volumenes:
            if fuel or re.search(r"LPG|CNG|hydrogen|natural gas", linea, re.I):
                contexto = fuel or "no-compatible"
            if contexto == "electrico" and not re.fullmatch(r"Electric(?:al)?[: ]*", linea, re.I):
                m = {"litros": None, "cilindros": None, "combustible": "electrico", "turbo": False, **potencias(linea)}
                if codigo := codigo_motor(linea):
                    m["codigo"] = codigo
                salida.append(m)
            continue
        if contexto == "no-compatible" and not fuel:
            continue
        for i, v in enumerate(volumenes):
            parte = linea[v.start():volumenes[i + 1].start() if i + 1 < len(volumenes) else len(linea)]
            litros = float(v[1].replace(",", ".")) if v[1] else round(int(re.sub(r"[, ]", "", v[2])) / 1000, 1)
            if not 0.3 <= litros <= 12:
                continue
            # Los prefijos B/F también son códigos Mazda; no prueban cilindros.
            cilindros = re.search(r"\b(?:[IVWH]-?\s*([2-9]|1[026])|([2-9]|1[026])[- ]cylinder)\b(?![.\d])|(?:inline|straight|flat)[- ]([2-9]|1[026])\b", parte, re.I)
            codigo = codigo_motor(parte)
            m = {"litros": round(litros, 1), "cilindros": int(next(g for g in cilindros.groups() if g)) if cilindros else None,
                 "combustible": combustible(parte) or fuel or contexto,
                 "turbo": bool(re.search(r"turbo|T-GD[iI]|\bT(?:SI|FSI|DI)\b", parte, re.I))}
            if codigo:
                m["codigo"] = codigo
            m.update(potencias(parte))
            salida.append(m)
    return unicos(salida)


def potencias(texto):
    resultado = {}
    for unidad in ("hp", "kW"):
        # No convertir un rango, una suma o cifras de dos motores en una potencia única.
        cifras = list(re.finditer(r"(?<![\w./+–—-])(\d+(?:\.\d+)?)\s*" + unidad + r"\b", texto, re.I))
        m = cifras[0] if len(cifras) == 1 else None
        if m and not re.search(r"\d\s*[-–—/+]\s*$", texto[:m.start()]):
            resultado[unidad] = float(m[1])
    return resultado


def transmisiones(valor):
    salida = []
    patron = r"(?:automatic\s+)?(?:e[- ]?CVT|CVT|continuously variable(?: transmission)?)(?:\s+\(?automatic\)?)?|(?:dual[- ]clutch(?: transmission)?|DCT|DSG)(?:\s+\(?(?:automatic|automated manual)\)?)?|automated manual|semi[- ]automatic|automatic|manual(?!\s+mode\b)|\b[AM]T\b"
    for linea in lineas(valor):
        linea = re.sub(r"(?:automatic|automated manual)\s*\(\s*(e[- ]?CVT|CVT|DCT|DSG|dual[- ]clutch)\s*\)", r"\1", linea, flags=re.I)
        fin, ultima = 0, None
        for m in re.finditer(patron, linea, re.I):
            nombre = m[0].lower()
            tipo = "e-cvt" if re.search(r"\be[- ]?cvt\b", nombre) else "cvt" if "cvt" in nombre or "variable" in nombre else "dct" if any(t in nombre for t in ("dual", "dct", "dsg")) else "manual" if nombre in ("manual", "mt") else "automatica"
            velocidades = re.findall(r"(\d{1,2}(?:/\d{1,2})*)[- ](?:speed|spd)", linea[fin:m.start()], re.I)
            if velocidades or tipo != ultima:
                salida.extend({"tipo": tipo, "velocidades": int(v) if v else None} for v in (velocidades[-1].split("/") if velocidades else [None]))
            fin, ultima = m.end(), tipo
    return unicos(salida)


def tracciones(valor):
    texto = limpiar(valor).lower()
    return [tipo for tipo, patron in (
        ("delantera", r"front[- ]wheel[- ]drive|\bff\b|\bfwd\b"),
        ("trasera", r"rear[- ]wheel[- ]drive|\bfr\b|\brwd\b"),
        ("4x4", r"four[- ]wheel[- ]drive|\b4wd\b|4[×x]4"),
        ("awd", r"all[- ]wheel[- ]drive|\bawd\b"),
    ) if re.search(patron, texto)]


def unicos(lista):
    return list({json.dumps(x, sort_keys=True): x for x in lista}.values())


def generaciones(wikitext):
    salida = []
    # recursive=True incluye infoboxes dentro de módulos/otros infoboxes.
    for caja in mw.parse(wikitext).filter_templates():
        if clave(str(caja.name)) not in ("infobox automobile", "infobox car", "infobox automobile generation", "infobox electric vehicle"):
            continue
        campos = {str(p.name).strip().lower(): p.value for p in caja.params}
        anos = limpiar(campos.get("production", "")) + "\n" + limpiar(campos.get("model_years", ""))
        numeros = [int(n) for n in re.findall(r"\b[12]\d{3}\b", anos)]
        if not numeros:
            continue
        ms = motores(campos.get("engine", ""))
        if not ms and campos.get("motor"):
            ms = motores("Electric: " + str(campos["motor"]))
        if not ms:
            continue
        if len(ms) == 1:
            ms[0].update(potencias(limpiar(campos.get("powerout", ""))))
        nombre = re.sub(r"\s+", " ", limpiar(campos.get("name", ""))).strip() or "Generación"
        hasta = None if re.search(r"present|current|ongoing", anos, re.I) else max(numeros)
        salida.append({"nombre": nombre, "desde": min(numeros), "hasta": hasta, "motores": ms,
                       "transmisiones": transmisiones(campos.get("transmission", "")),
                       "traccion": tracciones(campos.get("layout", ""))})
    if any(re.search(r"\bgeneration\b", g["nombre"], re.I) for g in salida):
        salida = [g for g in salida if re.search(r"\bgeneration\b", g["nombre"], re.I)]
    return unicos(salida)


class Descarga:
    def __init__(self, offline=False, pausa=6.5):
        self.offline, self.pausa, self.ultima = offline, pausa, 0
        CACHE.mkdir(parents=True, exist_ok=True)

    def json(self, url):
        ruta = CACHE / (hashlib.sha256(url.encode()).hexdigest() + ".json")
        if ruta.exists():
            return json.loads(ruta.read_text(encoding="utf-8"))
        if self.offline:
            raise ValueError("Sin respuesta en caché")
        for intento in range(3):
            time.sleep(max(0, self.pausa - (time.monotonic() - self.ultima)))
            try:
                req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
                with urllib.request.urlopen(req, timeout=90) as respuesta:
                    dato = json.load(respuesta)
                self.ultima = time.monotonic()
                if "error" in dato and dato["error"].get("code") in ("maxlag", "ratelimited"):
                    raise ValueError(dato["error"])
                ruta.write_text(json.dumps(dato, ensure_ascii=False), encoding="utf-8")
                return dato
            except (urllib.error.URLError, ValueError) as error:
                self.ultima = time.monotonic()
                if intento == 2:
                    raise ValueError(str(error)) from error
                limitado = isinstance(error, urllib.error.HTTPError) and error.code == 429
                if limitado:
                    self.pausa = max(6.5, self.pausa)
                reintentar = error.headers.get("Retry-After", "60") if limitado else ""
                espera = max(60, int(reintentar) if reintentar.isdigit() else 60) if limitado else 5 * (intento + 1)
                print(f"Reintento {intento + 1}: {error}; pausa {espera}s", flush=True)
                time.sleep(espera)

    def api(self, **parametros):
        return self.json(API + "?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, **parametros}))

    def articulo(self, titulo, revid=None):
        return self.api(action="parse", prop="wikitext|revid", **({"oldid": revid} if revid else {"page": titulo})).get("parse")


def catalogo():
    fuente = (ROOT / "src/datos/vehiculos.ts").read_text(encoding="utf-8")
    marcas = re.findall(r'"([^"]+)"', re.search(r"marcasPopulares = \[([\s\S]*?)\]", fuente)[1])
    return {marca: modelos for marca, modelos in json.loads((ROOT / "src/datos/vehiculos.json").read_text(encoding="utf-8"))["marcas"] if marca in marcas}


def sitelinks(red):
    consulta = '''SELECT ?item ?title ?label WHERE {
      ?item wdt:P31 wd:Q3231690 .
      ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title .
      ?item rdfs:label ?label FILTER(LANG(?label) = "en" || LANG(?label) = "es")
    }'''
    filas = red.json("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": consulta, "format": "json"}))["results"]["bindings"]
    indice = {}
    for fila in filas:
        for texto in (fila["label"]["value"], fila["title"]["value"]):
            indice.setdefault(clave(texto), [])
            if fila["title"]["value"] not in indice[clave(texto)]:
                indice[clave(texto)].append(fila["title"]["value"])
    return indice


def candidatos(marca, fila):
    # Los alias del catálogo incluyen familias emparentadas (Sentra/Sunny/Sylphy).
    # No son prueba suficiente de que compartan motores ni generaciones.
    return [f"{marca} {fila[0]}"]


def titulo_valido(titulo, nombres):
    # Una redirección a otra familia no autoriza atribuir sus motores a este modelo.
    t = clave(re.sub(r"\s*\([^)]*\)\s*$", "", titulo))
    return any(clave(titulo) == clave(n) or ("(" not in n and t == clave(n)) for n in nombres)


def reporte(datos, marcas, fallos):
    modelos = datos["modelos"]
    total = sum(map(len, marcas.values()))
    procesados = len(set(modelos) | set(fallos))
    lineas = ["# Cobertura de especificaciones", "", f"Generada: {datos['generada']}. Fuente: Wikipedia en inglés (CC BY-SA 4.0).", "",
              f"Entradas procesadas: {procesados}/{total}. Pendientes de este recorrido: {total - procesados}. La cobertura mide datos disponibles; no prueba ausencia de artículos ni de versiones.", "",
              "Los rangos incluyen producción y model years. Opciones globales, no versiones vendidas en Panamá; las listas no establecen combinaciones motor/caja/tracción.", "",
              "| Marca | Con motores | Catálogo | Cobertura |", "|---|---:|---:|---:|"]
    for marca, filas in marcas.items():
        n = sum(f"{marca}|{m[0]}" in modelos for m in filas)
        lineas.append(f"| {marca} | {n} | {len(filas)} | {n / len(filas):.1%} |")
    piloto = json.loads((ROOT / "scripts/fotos/seleccion.json").read_text(encoding="utf-8"))
    total = sum(f"{m['marca']}|{m['modelo']}" in modelos for m in piloto)
    lineas += ["", f"## Piloto de Panamá: {total}/{len(piloto)} ({total / len(piloto):.1%})", "", "| Modelo | Resultado |", "|---|---|"]
    for m in piloto:
        k = f"{m['marca']}|{m['modelo']}"
        dato = modelos.get(k)
        reciente = max(dato["generaciones"], key=lambda g: g["desde"]) if dato else None
        estado = f"{len(dato['generaciones'])} generaciones; [fuente de la más reciente]({reciente.get('url', dato['url'])}?oldid={reciente.get('revid', dato['revid'])})" if dato else fallos.get(k, "Sin motores")
        if dato and k in fallos:
            estado += "; " + fallos[k]
        lineas.append(f"| {k.replace('|', ' ')} | {estado} |")
    lineas += ["", "## Límites y descartes", "", "No se deducen combustibles, cilindros, potencia ni cajas por conocimiento del modelo. Los datos ausentes son null. No se convierten PS a hp ni kW a hp. Plantillas desconocidas y tablas de specs no se expanden. Se siguen artículos de generación enlazados con main solo dentro del mismo modelo, con URL y revisión propias. Los alias del catálogo no autorizan heredar motores de otra familia.", ""]
    for motivo, n in Counter(fallos.values()).most_common():
        lineas.append(f"- {motivo}: {n}")
    lineas += ["", "Detalle completo de ausencias (incluye artículos descartados):", ""]
    lineas += [f"- {k.replace('|', ' ')}: {v}" for k, v in sorted(fallos.items())]
    texto = "\n".join(lineas) + "\n"
    (ROOT / "scripts/vehiculos/specs-cobertura.md").write_text(texto, encoding="utf-8")
    print("\n".join(lineas[:lineas.index("## Límites y descartes")]), flush=True)


def guardar(datos):
    destino = ROOT / "src/datos/especificaciones.json"
    compacto = lambda valor: json.dumps(valor, ensure_ascii=False, separators=(",", ":"))
    contenido = compacto(datos)
    carga = '// Generado por scripts/vehiculos/specs.py. Datos adaptados: CC BY-SA 4.0.\nimport type { Especificaciones } from "./vehiculos";\n'
    if len(contenido.encode("utf-8")) <= 600_000:
        destino.write_text(contenido, encoding="utf-8")
        carga += 'export function especificacionesDe(_marca: string | null): Especificaciones { return require("./especificaciones.json"); }\n'
    else:
        carpeta = destino.parent / "especificaciones"
        carpeta.mkdir(exist_ok=True)
        archivos = {}
        carga += 'const marcas: Record<string, () => Especificaciones["modelos"]> = {\n'
        for marca in sorted({k.split("|")[0] for k in datos["modelos"]}):
            nombre = clave(marca).replace(" ", "-") + ".json"
            archivos[marca] = "especificaciones/" + nombre
            modelos = {k: v for k, v in datos["modelos"].items() if k.startswith(marca + "|")}
            (carpeta / nombre).write_text(compacto(modelos), encoding="utf-8")
            carga += f'  {json.dumps(marca)}: () => require("./especificaciones/{nombre}"),\n'
        carga += '};\nexport function especificacionesDe(marca: string | null): Especificaciones {\n  return { ...require("./especificaciones.json"), modelos: marca && Object.hasOwn(marcas, marca) ? marcas[marca]() : {} };\n}\n'
        destino.write_text(compacto({**datos, "modelos": {}, "archivos": archivos}), encoding="utf-8")
    (destino.parent / "especificaciones-carga.ts").write_text(carga, encoding="utf-8")
    print(f"JSON completo: {len(contenido.encode('utf-8')):,} bytes; {'por marca, carga al consultar' if len(contenido.encode('utf-8')) > 600_000 else 'un archivo'}", flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--offline", action="store_true")
    cli.add_argument("--fixtures", action="store_true", help="guardar las tres fuentes de regresión")
    cli.add_argument("--pausa", type=float, default=6.5)
    args = cli.parse_args()
    red = Descarga(args.offline, args.pausa)
    if args.fixtures:
        destino = ROOT / "pruebas/fixtures"
        destino.mkdir(exist_ok=True)
        for titulo in ("Toyota Hilux", "Changan CS35 Plus", "Kia Sportage"):
            a = red.articulo(titulo)
            if not a:
                raise ValueError(f"No se obtuvo {titulo}")
            nombre = titulo.lower().replace(" ", "-")
            (destino / f"{nombre}.wiki").write_text(a["wikitext"], encoding="utf-8")
            (destino / f"{nombre}.json").write_text(json.dumps({"url": "https://en.wikipedia.org/wiki/" + titulo.replace(" ", "_"), "revid": a["revid"], "licencia": "CC BY-SA 4.0"}, ensure_ascii=False), encoding="utf-8")
            print(titulo, a["revid"], len(a["wikitext"]), flush=True)
        return
    marcas = catalogo()
    indice = sitelinks(red)
    salida = {"fuente": FUENTE, "generada": datetime.now(timezone.utc).date().isoformat(), "modelos": {}}
    fallos, articulos, busquedas = {}, {}, {}
    piloto = {f"{m['marca']}|{m['modelo']}" for m in json.loads((ROOT / "scripts/fotos/seleccion.json").read_text(encoding="utf-8"))}
    filas = [(m, f) for m, fs in marcas.items() for f in fs]
    filas.sort(key=lambda mf: f"{mf[0]}|{mf[1][0]}" not in piloto)
    titulos_wiki = {f"{m}|{f[0]}": list(dict.fromkeys(t for s in candidatos(m, f) for t in indice.get(clave(s), []) if titulo_valido(t, candidatos(m, f)))) for m, f in filas}
    ruta_consultas = CACHE / "consultas-modelos.json"
    consultas = json.loads(ruta_consultas.read_text(encoding="utf-8")) if ruta_consultas.exists() else {}
    try:
        for n, (marca, fila) in enumerate(filas):
            k = f"{marca}|{fila[0]}"
            nombres = candidatos(marca, fila)
            titulos = titulos_wiki[k]
            fuentes, gs = [], []
            try:
                if not titulos:
                    if k not in busquedas:
                        # Una consulta OR busca ocho títulos exactos; las coincidencias se validan por modelo.
                        guardada = consultas.get(k)
                        lote = [(marca, fila)] if guardada else [(marca, fila), *[(m, f) for m, f in filas[n + 1:] if not titulos_wiki[f"{m}|{f[0]}"] and f"{m}|{f[0]}" not in busquedas and f"{m}|{f[0]}" not in consultas]][:8]
                        consulta = guardada or " OR ".join('"' + candidatos(m, f)[0].replace('"', '') + '"' for m, f in lote)
                        resultados = red.api(action="query", list="search", srsearch=consulta, srlimit=100).get("query", {}).get("search", [])
                        for m, f in lote:
                            consultas[f"{m}|{f[0]}"] = consulta
                            busquedas[f"{m}|{f[0]}"] = [r["title"] for r in resultados if titulo_valido(r["title"], candidatos(m, f))]
                        if not guardada:
                            ruta_consultas.write_text(json.dumps(consultas, ensure_ascii=False), encoding="utf-8")
                    titulos = busquedas.get(k, [])
                if not titulos:
                    fallos[k] = "Búsqueda sin coincidencia de título validada"
                    continue
                for titulo in titulos:
                    if titulo not in articulos:
                        articulos[titulo] = red.articulo(titulo)
                    a = articulos[titulo]
                    if not a or not titulo_valido(a["title"], nombres) or re.match(r"\s*#redirect", a["wikitext"], re.I):
                        continue
                    url = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(a["title"].replace(" ", "_"))
                    propias = generaciones(a["wikitext"])
                    for g in propias:
                        g.update(url=url, revid=a["revid"])
                    gs.extend(propias)
                    fuentes.append((url, a["revid"]))
                    if any(g["hasta"] is None or g["hasta"] >= datetime.now().year for g in propias):
                        continue
                    # Artículos de generación enlazados por {{main}}; solo la misma familia.
                    for t in mw.parse(a["wikitext"]).filter_templates():
                        if clave(str(t.name)) != "main":
                            continue
                        for p in t.params:
                            sub = str(p.value).strip()
                            if not str(p.name).strip().isdigit() or not titulo_valido(sub, nombres) or sub == a["title"]:
                                continue
                            if sub not in articulos:
                                articulos[sub] = red.articulo(sub)
                            b = articulos[sub]
                            if b and titulo_valido(b["title"], nombres) and not re.match(r"\s*#redirect", b["wikitext"], re.I):
                                for g in generaciones(b["wikitext"]):
                                    g.update(url="https://en.wikipedia.org/wiki/" + urllib.parse.quote(b["title"].replace(" ", "_")), revid=b["revid"])
                                    if not any(otra["desde"] == g["desde"] for otra in gs):
                                        gs.append(g)
                if not gs or not fuentes:
                    fallos[k] = "Infobox sin motores interpretables o sin rango de años" if fuentes else "Artículo no disponible, redirección o modelo distinto descartado"
                    continue
                salida["modelos"][k] = {"url": fuentes[0][0], "revid": fuentes[0][1], "generaciones": unicos(gs)}
            except ValueError as error:
                fallos[k] = f"Descarga/caché no disponible: {str(error)[:120]}"
                if gs and fuentes:
                    salida["modelos"][k] = {"url": fuentes[0][0], "revid": fuentes[0][1], "generaciones": unicos(gs)}
                    fallos[k] = "Datos parciales; " + fallos[k]
            finally:
                if n % 5 == 0:
                    print(f"{n + 1}/{len(filas)} · {len(salida['modelos'])} con motores · {k}", flush=True)
                if n % 100 == 0:
                    (CACHE / "progreso.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    finally:
        guardar(salida)
        (CACHE / "fallos.json").write_text(json.dumps(fallos, ensure_ascii=False), encoding="utf-8")
        reporte(salida, marcas, fallos)


if __name__ == "__main__":
    main()
