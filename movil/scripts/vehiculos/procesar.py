# Convierte el crudo de Wikidata (CC0) a scripts/vehiculos/wikidata.json.
# Después ejecutar node scripts/vehiculos/combinar.mts para generar el catálogo empaquetado.
import json, re, sys, unicodedata, collections
D = sys.argv[1]; SALIDA = sys.argv[2]
cargar = lambda n: json.load(open(f"{D}/crudo.json.{n}.json", encoding="utf-8"))
qid = lambda u: u.rsplit("/", 1)[-1]
val = lambda r, k: r[k]["value"] if k in r else None
def anio(v):
    m = re.match(r"^\+?(\d{4})-", v or "")
    return int(m.group(1)) if m else None

ent = {}
for r in cargar("entidades"):
    e = ent.setdefault(qid(r["e"]["value"]), {})
    for k in ("en", "es"):
        if k in r: e[k] = r[k]["value"]

mod = collections.defaultdict(lambda: {"marcas": set(), "fabricantes": set(), "en": None, "es": None, "ini": set(), "fin": set()})
for r in cargar("modelos"):
    m = mod[qid(r["m"]["value"])]
    if "brand" in r: m["marcas"].add(qid(r["brand"]["value"]))
    if "maker" in r: m["fabricantes"].add(qid(r["maker"]["value"]))
    m["en"] = m["en"] or val(r, "en"); m["es"] = m["es"] or val(r, "es")
    if anio(val(r, "ini")): m["ini"].add(anio(val(r, "ini")))
    if anio(val(r, "fin")): m["fin"].add(anio(val(r, "fin")))
alias = collections.defaultdict(set)
for r in cargar("alias"): alias[qid(r["m"]["value"])].add(r["a"]["value"].strip())

SUFIJOS = r"( (Motor Corporation|Motor Company|Motor Co\.?|Motors? Corporation|Automobile Company|Automobiles?|Automotive|Motors|Motor|Auto|Group|Corporation|Company|Limited|Co\.,? Ltd\.?|AG|SE|S\.A\.|S\.p\.A\.|GmbH|Inc\.|Ltd\.?|marque|Cars|Car Company|Holdings|International))+$"
FIJOS = {"Mercedes-Benz Group": "Mercedes-Benz", "Daimler": "Mercedes-Benz", "Mercedes-Benz Cars": "Mercedes-Benz",
         "Volkswagen Passenger Cars": "Volkswagen", "GM Daewoo": "Daewoo", "General Motors": "GM", "Stellantis": "Stellantis",
         "SAIC-GM-Wuling": "Wuling", "Great Wall": "Great Wall", "Chery Automobile": "Chery"}
def limpiar(n):
    n = re.sub(r"\s*\(.*?\)\s*$", "", n.strip())
    n = FIJOS.get(n, n)
    return FIJOS.get(re.sub(SUFIJOS, "", n).strip(), re.sub(SUFIJOS, "", n).strip()) or n
nombre_ent = lambda q: limpiar(ent.get(q, {}).get("en") or ent.get(q, {}).get("es") or "")

def clave(s):
    s = re.sub(r"['’‘`´]", "", s)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()

# Marca candidata: P1716 (marca) y si no hay, el fabricante limpio.
filas = []
for q, m in mod.items():
    etiqueta = re.sub(r"^Category:", "", (m["en"] or m["es"] or "").strip())
    etiqueta = re.sub(r"(?i)\s+\d+(st|nd|rd|th) generation$", "", etiqueta)
    if not etiqueta or re.match(r"^Q\d+$", etiqueta): continue
    candidatas = [nombre_ent(b) for b in m["marcas"]] or [nombre_ent(f) for f in m["fabricantes"]]
    candidatas = [c for c in candidatas if c]
    if not candidatas: continue
    ini, fin = (min(m["ini"]) if m["ini"] else None), (max(m["fin"]) if m["fin"] else None)
    if fin and fin < 1970: continue
    if ini and ini < 1965 and not fin: continue
    if re.match(r"^19[0-6]\d\b", etiqueta): continue
    if re.search(r"(?i)\b(transmission|gearbox|engine|motor de|platform|plataforma|concept|prototype|truck|bus|tractor)\b", etiqueta): continue
    if ini and ini > 2028: continue
    filas.append((q, etiqueta, candidatas, ini, fin, m["es"]))

# Una etiqueta que empieza con otra marca conocida manda (Haval H6, Toyota Corolla Levin, Buick Excelle GT).
cuenta = collections.Counter(c for _, _, cs, *_ in filas for c in set(cs))
conocidas = sorted({c for c, n in cuenta.items() if n >= 2}, key=len, reverse=True)
salida = collections.defaultdict(dict)
for q, etiqueta, cs, ini, fin, es in filas:
    k = clave(etiqueta)
    marca = next((c for c in conocidas if k == clave(c) or k.startswith(clave(c) + " ")), None) or cs[0]
    nombre = etiqueta
    pref = re.compile(r"^" + r"[\s\-]*".join(map(re.escape, marca.split())) + r"[\s\-:]+", re.I)
    if pref.match(nombre) and pref.sub("", nombre).strip(): nombre = pref.sub("", nombre).strip()
    # Generaciones y variantes de mercado se unen al modelo base; un nombre entre paréntesis queda como alias.
    extra = set()
    par = re.match(r"^(.*?)\s*\(([^)]*)\)\s*$", nombre)
    if par and par.group(1).strip():
        dentro = par.group(2).strip()
        if re.search(r"(?i)generation|generación|^[A-Z0-9][A-Z0-9\-]{0,5}$|^\d{4}$|^(china|india|europe|usa|japan|brasil|brazil)$", dentro):
            nombre = par.group(1).strip()
        elif re.match(r"^[A-ZÁÉÍÓÚ][a-záéíóú]+( [A-Za-z0-9]+)?$", dentro):
            extra.add(dentro)
    if nombre[:1].islower(): nombre = nombre[:1].upper() + nombre[1:]
    nombre = nombre[:60]
    otros = sorted({a for a in alias[q] | extra | ({es} if es else set()) if a and clave(a) not in (clave(nombre), clave(etiqueta)) and len(a) <= 40})[:4]
    previo = salida[marca].get(clave(nombre))
    if previo:  # mismo nombre visible: unir años y alias
        previo[1] = min(filter(None, [previo[1], ini]), default=None); previo[2] = max(filter(None, [previo[2], fin]), default=None)
        previo[3] = "|".join(sorted(set(filter(None, previo[3].split("|"))) | set(otros)))[:160]
    else:
        salida[marca][clave(nombre)] = [nombre, ini, fin, "|".join(otros)]

marcas = sorted(([m, sorted(v.values(), key=lambda x: clave(x[0]))] for m, v in salida.items()), key=lambda x: clave(x[0]))
datos = {"fuente": "Wikidata, CC0 1.0, consulta del 2026-11-15", "marcas": [[m, [[n, i, f, a] if a else ([n, i, f] if (i or f) else [n]) for n, i, f, a in ms]] for m, ms in marcas]}
json.dump(datos, open(SALIDA, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
total = sum(len(ms) for _, ms in marcas)
print("marcas", len(marcas), "modelos", total)
for b in ["Changan", "Chery", "JAC", "Geely", "BYD", "Jetour", "Haval", "Great Wall", "MG", "DFSK", "Toyota", "Hyundai", "Kia", "Nissan", "Suzuki", "Mitsubishi", "Chevrolet", "Honda", "Mazda", "Ford", "Volkswagen", "Jeep", "Isuzu", "Mercedes-Benz", "BMW"]:
    ms = dict(marcas).get(b)
    print(b, len(ms) if ms else 0, [x[0] for x in (ms or [])][:14])
