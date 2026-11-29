"""Genera variantes locales de pintura y hojas de revisión de los contornos."""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageFont
from piloto import clave as clave_modelo

MOVIL = Path(__file__).resolve().parents[2]
ASSETS = MOVIL / "assets/carros"
SALIDA = MOVIL.parent / "test-results/pintura"


def pintar(imagen, contorno, colores):
    rgb = np.asarray(imagen).astype(np.float32)
    mascara = Image.new("L", imagen.size)
    dibujo = ImageDraw.Draw(mascara)
    for panel in contorno["paneles"]:
        dibujo.polygon([tuple(punto) for punto in panel], fill=255)
    pintura = np.asarray(mascara.filter(ImageFilter.GaussianBlur(0.65))) / 255
    canal = contorno["canal"]
    croma = rgb[:, :, canal] - np.max(rgb[:, :, [i for i in range(3) if i != canal]], axis=2)
    pintura *= np.clip((croma - 3) / 20, 0, 1)
    # Los píxeles muy saturados prolongan bordes de carrocería que el trazado dejó fuera.
    pintura = np.maximum(pintura, np.clip((croma - 18) / 32, 0, 1))
    reflejos = Image.new("L", imagen.size)
    dibujo = ImageDraw.Draw(reflejos)
    for panel in contorno.get("reflejos", []):
        dibujo.polygon([tuple(punto) for punto in panel], fill=255)
    # En un panel identificado, la reflexión cambia de tono y conserva su brillo.
    pintura = np.maximum(pintura, np.asarray(reflejos.filter(ImageFilter.GaussianBlur(0.65))) / 255)
    reservas = Image.new("L", imagen.size)
    dibujo = ImageDraw.Draw(reservas)
    for panel in contorno["reservas"]:
        dibujo.polygon([tuple(punto) for punto in panel], fill=255)
    pintura *= 1 - np.asarray(reservas.filter(ImageFilter.GaussianBlur(0.45))) / 255
    pintura *= np.clip((rgb[:, :, 3] - 5) / 250, 0, 1)
    luz = rgb[:, :, :3] @ np.array([0.299, 0.587, 0.114])
    iluminacion = luz[pintura > 0.7]
    assert iluminacion.size, "La máscara no alcanza una superficie de pintura."
    centro = np.median(iluminacion)
    relieve = (luz - centro) / 255
    for nombre, hex_color in colores.items():
        base = np.array(list(bytes.fromhex(hex_color[1:])), dtype=float) / 255
        fuerza = 0.30 + 0.42 * base.mean()
        resultado = np.clip(base * 0.9 + 0.018 + relieve[:, :, None] * fuerza, 0, 1)
        reflejo = np.clip((luz - 175) / 80, 0, 1)[:, :, None] * 0.45
        resultado = (resultado * (1 - reflejo) + reflejo) * 255
        final = rgb.copy()
        final[:, :, :3] += (resultado - rgb[:, :, :3]) * pintura[:, :, None]
        yield nombre, Image.fromarray(np.rint(final).astype(np.uint8))


def hoja(clave, original, variantes):
    muestras = [("Original", original), *variantes.items()]
    imagen = Image.new("RGB", (1250, len(muestras) * 220), "#fafafa")
    dibujo = ImageDraw.Draw(imagen)
    fuente = ImageFont.load_default(size=16)
    for i, (color, muestra) in enumerate(muestras):
        y = i * 220
        dibujo.rectangle((625, y, 1249, y + 219), fill="#18191c")
        vista = ImageOps.contain(muestra, (600, 195))
        for x, tinta in [(0, "#101010"), (625, "#ffffff")]:
            dibujo.text((x + 10, y + 3), color.capitalize(), font=fuente, fill=tinta)
            imagen.paste(vista, (x + (625 - vista.width) // 2, y + 21), vista)
    imagen.save(SALIDA / f"{clave}.png")


def escribir(ruta, datos):
    if ruta.exists() and ruta.read_bytes() == datos:
        return
    temporal = ruta.with_suffix(ruta.suffix + ".tmp")
    temporal.write_bytes(datos)
    temporal.replace(ruta)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--incorporar", action="store_true", help="Copia las variantes a los recursos y genera la tabla de Metro.")
    parser.add_argument("--solo", nargs="+", help="Limita la hoja de revisión a estas claves.")
    args = parser.parse_args()
    incorporar = args.incorporar
    contornos = json.loads(Path(__file__).with_name("pinturas.json").read_text(encoding="utf-8"))
    if args.solo:
        if incorporar or any(clave not in contornos for clave in args.solo):
            parser.error("Usa --solo con claves de pinturas.json para revisar borradores.")
        contornos = {clave: contornos[clave] for clave in args.solo}
    colores = json.loads(subprocess.run(
        ["node", "--input-type=module", "-e", "import {paletas} from './src/tema.ts'; process.stdout.write(JSON.stringify(paletas.claro.pinturas));"],
        cwd=MOVIL, capture_output=True, text=True, check=True,
    ).stdout)
    destino = ASSETS / "pinturas" if incorporar else SALIDA / "variantes"
    destino.mkdir(parents=True, exist_ok=True)
    filas = []
    creditos = ["# Variantes con pintura simulada", "", "Garage Spaceboard eliminó el fondo y modificó el color de la carrocería. Cada variante respeta la licencia de su fuente.", ""]
    seleccion = json.loads(Path(__file__).with_name("seleccion.json").read_text(encoding="utf-8"))
    fotos = {clave_modelo(fila["marca"], fila["modelo"]): fila["foto"] for fila in seleccion if fila["foto"]}
    for clave, contorno in contornos.items():
        archivo = ASSETS / f"{clave}.webp"
        assert hashlib.sha256(archivo.read_bytes()).hexdigest() == contorno["sha256"], f"Revisar la máscara de {clave}: cambió la foto."
        original = Image.open(archivo).convert("RGBA")
        variantes = dict(pintar(original, contorno, colores))
        for color, imagen in variantes.items():
            ruta = destino / f"{clave}-{color}.webp"
            datos = BytesIO()
            imagen.save(datos, "WEBP", quality=82, method=6, exact=True)
            assert 0 < len(datos.getvalue()) < 150_000, ruta
            with Image.open(datos) as variante:
                assert variante.size == original.size and variante.getchannel("A").tobytes() == original.getchannel("A").tobytes(), ruta
            escribir(ruta, datos.getvalue())
            filas.append(f'  "{ruta.name}": require("../../assets/carros/pinturas/{ruta.name}"),')
        hoja(clave, original, variantes)
        foto = fotos[clave]
        creditos.append(f'- **{clave}** · [{foto["titulo"]}]({foto["ficha"]}) · {foto["autor"]} · [{foto["licencia"]}]({foto["licenciaUrl"]})')
    if incorporar:
        escribir(MOVIL / "src/datos/pinturas-recursos.ts", (
            "// Generado por scripts/fotos/pintar.py. Recursos locales para Metro.\n"
            + "export const pinturasRecursos: Partial<Record<string, number>> = {\n"
            + "\n".join(filas) + "\n};\n").encode())
        escribir(MOVIL / "src/datos/pinturas-modelos.ts", (
            "// Generado por scripts/fotos/pintar.py. Fotos con máscara revisada.\n"
            + "export const pinturasModelos = "
            + json.dumps([f"{clave}.webp" for clave in contornos]) + ";\n").encode())
        escribir(destino / "CREDITOS.md", ("\n".join(creditos) + "\n").encode())
    print(f"{len(contornos)} fotos, {len(filas)} variantes, {sum(p.stat().st_size for p in destino.glob('*.webp'))} bytes")


if __name__ == "__main__":
    main()
