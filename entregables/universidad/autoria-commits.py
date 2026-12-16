#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tabla de autoria de commits de garage-spaceboard a partir del registro de relevo.

Heuristica por sesion, no prueba de autoria:
- Lee el registro de relevo (el archivo que indicas con --relevo), filtra
  repo == garage-spaceboard y ordena las entradas por t.
- Cada entrada con commit atribuye a su agente los commits de
  git rev-list <commit_anterior_atribuido>..<commit>. La primera entrada solo
  atribuye su propio commit, porque no hay commit anterior con que cerrar el rango.
- Un commit cubierto por varias entradas queda con el agente de la primera que lo cubre.
- Lo que ninguna entrada cubre queda como "sin registro (Angel o agente sin hook)".
- Nunca lee ni imprime el campo msg. Solo usa la biblioteca estandar.

Uso:
  python autoria-commits.py --relevo RUTA [--repo RUTA] [--nombre-repo garage-spaceboard]

--relevo es obligatorio: el script no asume la ubicación del registro en tu equipo.
Ejemplo: python autoria-commits.py --relevo "$HOME/.agents/relevo.jsonl"

La tabla Markdown va a stdout. Avisos y conteos van a stderr.
"""

import argparse
import collections
import json
import subprocess
import sys
from pathlib import Path

SIN_REGISTRO = "sin registro (Angel o agente sin hook)"
AGENTES_CONOCIDOS = {"claude", "codex"}
RAIZ_REPO = Path(__file__).resolve().parents[2]


def git(repo, *args):
    """Corre git sobre el repo y devuelve (codigo de salida, stdout)."""
    r = subprocess.run(
        ["git", "-C", str(repo), *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    return r.returncode, r.stdout


def cargar_relevo(ruta, nombre_repo):
    """Devuelve (entradas con commit ordenadas por t, total del repo, lineas no validas).

    Solo toma los campos t, agente, repo y commit. El campo msg no se lee.
    """
    entradas, total, malas = [], 0, 0
    with open(ruta, encoding="utf-8") as f:
        for linea in f:
            linea = linea.strip()
            if not linea:
                continue
            try:
                d = json.loads(linea)
            except json.JSONDecodeError:
                malas += 1
                continue
            if not isinstance(d, dict):
                malas += 1
                continue
            if d.get("repo") != nombre_repo:
                continue
            total += 1
            if not d.get("commit"):
                continue
            agente = str(d.get("agente") or "").strip().lower()
            entradas.append({
                "t": float(d.get("t") or 0),
                "agente": agente if agente in AGENTES_CONOCIDOS else "otro",
                "commit": str(d["commit"]).strip(),
            })
    entradas.sort(key=lambda e: e["t"])  # sort es estable: los empates siguen el orden del archivo
    return entradas, total, malas


def resolver(repo, ref):
    """Devuelve el SHA completo del commit o None si no existe en el repo."""
    code, out = git(repo, "rev-parse", "--verify", "--quiet", ref + "^{commit}")
    return out.strip() if code == 0 else None


def atribuir(repo, entradas):
    """Asigna cada commit al agente de la primera entrada que lo cubre.

    Devuelve (autor por SHA completo, avisos).
    """
    autor, avisos, previo = {}, [], None
    for e in entradas:
        sha = resolver(repo, e["commit"])
        if sha is None:
            avisos.append(f"commit no encontrado en el repo: {e['commit']} ({e['agente']})")
            continue
        if previo is None:
            cubiertos = [sha]
        else:
            code, out = git(repo, "rev-list", f"{previo}..{sha}")
            if code != 0:
                avisos.append(f"rev-list fallo {previo[:7]}..{sha[:7]}; solo se atribuye {sha[:7]}")
                cubiertos = [sha]
            else:
                cubiertos = out.split()
        for c in cubiertos:
            autor.setdefault(c, e["agente"])
        previo = sha
    return autor, avisos


def tabla(repo, autor):
    """Filas (commit corto, fecha, asunto, autor probable) de las ramas locales y de los commits atribuidos."""
    code, out = git(
        repo,
        "log", "--reverse", "--topo-order", "--date=short",
        "--format=%H%x1f%h%x1f%ad%x1f%s",
        "--branches", *sorted(autor),
    )
    filas = []
    if code != 0:
        return filas, code
    for linea in out.splitlines():
        partes = linea.split("\x1f")
        if len(partes) != 4:
            continue
        completo, corto, fecha, asunto = partes
        filas.append((corto, fecha, asunto.replace("|", "\\|"), autor.get(completo, SIN_REGISTRO)))
    return filas, 0


def main():
    ap = argparse.ArgumentParser(description="Tabla de autoria de commits a partir del registro de relevo.")
    ap.add_argument("--repo", default=str(RAIZ_REPO), help="ruta del repo git")
    ap.add_argument("--relevo", required=True, help="ruta de relevo.jsonl (obligatoria)")
    ap.add_argument("--nombre-repo", default="garage-spaceboard", help="valor del campo repo a filtrar")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    entradas, total, malas = cargar_relevo(args.relevo, args.nombre_repo)
    autor, avisos = atribuir(args.repo, entradas)
    filas, code = tabla(args.repo, autor)
    if code != 0:
        print("git log fallo; revisa --repo", file=sys.stderr)
        return 1

    print("| Commit | Fecha | Asunto | Autor probable |")
    print("| --- | --- | --- | --- |")
    for corto, fecha, asunto, quien in filas:
        print(f"| `{corto}` | {fecha} | {asunto} | {quien} |")
    print()
    print("| Autor probable | Commits |")
    print("| --- | ---: |")
    for quien, n in collections.Counter(f[3] for f in filas).most_common():
        print(f"| {quien} | {n} |")
    print(f"\nTotal: {len(filas)} commits en las ramas locales.")

    print(f"relevo: {total} entradas de {args.nombre_repo}, {len(entradas)} con commit, "
          f"{malas} lineas no validas", file=sys.stderr)
    for aviso in avisos:
        print(f"aviso: {aviso}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
