# Descarga modelos de automóvil de Wikidata (CC0) a JSON crudo.
import json, sys, time, urllib.parse, urllib.request
OUT = sys.argv[1]
UA = "Mozilla/5.0 (compatible; research-script/1.0)"
def sparql(q):
    url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q})
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
    for intento in range(3):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("reintento", intento, e, file=sys.stderr); time.sleep(75)
    raise SystemExit("falló la consulta")
base = """SELECT ?m ?brand ?maker ?en ?es ?ini ?fin WHERE {
  ?m wdt:P31 wd:Q3231690 .
  OPTIONAL { ?m wdt:P1716 ?brand }
  OPTIONAL { ?m wdt:P176 ?maker }
  OPTIONAL { ?m rdfs:label ?en FILTER(lang(?en)="en") }
  OPTIONAL { ?m rdfs:label ?es FILTER(lang(?es)="es") }
  OPTIONAL { ?m wdt:P571|wdt:P2031|wdt:P580 ?ini }
  OPTIONAL { ?m wdt:P2669|wdt:P2032|wdt:P730|wdt:P582 ?fin }
}"""
import os
def guardada(nombre, q):
    ruta = OUT + "." + nombre + ".json"
    if os.path.exists(ruta): return json.load(open(ruta, encoding="utf-8"))
    filas = sparql(q); json.dump(filas, open(ruta, "w", encoding="utf-8"), ensure_ascii=False)
    print(nombre, len(filas)); time.sleep(70); return filas
filas = guardada("modelos", base)
alias = guardada("alias", """SELECT ?m ?a WHERE { ?m wdt:P31 wd:Q3231690 ; skos:altLabel ?a FILTER(lang(?a)="en" || lang(?a)="es") }""")
entidades = guardada("entidades", """SELECT DISTINCT ?e ?en ?es WHERE {
  ?m wdt:P31 wd:Q3231690 . { ?m wdt:P1716 ?e } UNION { ?m wdt:P176 ?e }
  OPTIONAL { ?e rdfs:label ?en FILTER(lang(?en)="en") }
  OPTIONAL { ?e rdfs:label ?es FILTER(lang(?es)="es") } }""")
json.dump({"modelos": filas, "alias": alias, "entidades": entidades}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False)
