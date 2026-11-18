"""Desde movil/: ../test-results/venv-fotos/Scripts/python.exe -m unittest discover -s pruebas -p specs_test.py"""
import json
import sys
import unittest
from unittest.mock import patch, Mock
from tempfile import TemporaryDirectory
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts/vehiculos"))
import specs
from specs import generaciones, motores, transmisiones, limpiar, titulo_valido, potencias


class Especificaciones(unittest.TestCase):
    def test_reusa_consulta_cacheada_aunque_cambie_el_lote(self):
        red = Mock()
        red.api.return_value = {"query": {"search": []}}
        with TemporaryDirectory() as carpeta, patch.object(specs, "CACHE", Path(carpeta)), \
                patch.object(specs, "sitelinks", return_value={}), patch.object(specs, "Descarga", return_value=red), \
                patch.object(specs, "guardar"), patch.object(specs, "reporte"), \
                patch.object(sys, "argv", ["specs.py", "--offline"]):
            with patch.object(specs, "catalogo", return_value={"Ficticia": [["Uno"], ["Dos"]]}):
                specs.main()
            original = red.api.call_args.kwargs["srsearch"]
            with patch.object(specs, "catalogo", return_value={"Ficticia": [["Dos"]]}):
                specs.main()
            self.assertEqual(red.api.call_args.kwargs["srsearch"], original)

    def test_descarga_parcial_conserva_generaciones_verificadas(self):
        red = Mock()
        red.articulo.side_effect = [
            {"title": "Toyota Hilux", "revid": 123, "wikitext": "{{Infobox automobile|name=First generation|production=2000–2005|engine=2.4 L diesel}}\n{{main|Toyota Hilux (segunda generación)}}"},
            ValueError("Fallo simulado de red"),
        ]
        with TemporaryDirectory() as carpeta, patch.object(specs, "CACHE", Path(carpeta)), \
                patch.object(specs, "catalogo", return_value={"Toyota": [["Hilux"]]}), \
                patch.object(specs, "sitelinks", return_value={"toyota hilux": ["Toyota Hilux"]}), \
                patch.object(specs, "Descarga", return_value=red), \
                patch.object(specs, "guardar") as guardar, patch.object(specs, "reporte") as reporte, \
                patch.object(sys, "argv", ["specs.py", "--offline"]):
            specs.main()
        datos = guardar.call_args[0][0]
        self.assertEqual(datos["modelos"]["Toyota|Hilux"]["generaciones"][0]["desde"], 2000)
        self.assertIn("Datos parciales", reporte.call_args[0][2]["Toyota|Hilux"])

    def fixture(self, nombre):
        base = Path(__file__).parent / "fixtures" / nombre
        self.assertIsInstance(json.loads(base.with_suffix(".json").read_text(encoding="utf-8"))["revid"], int)
        return generaciones(base.with_suffix(".wiki").read_text(encoding="utf-8"))

    def test_hilux_octava(self):
        gs = self.fixture("toyota-hilux")
        self.assertFalse(any("Sport Rider" in g["nombre"] for g in gs), "una variante con infobox propio no es una generación")
        g = next(g for g in gs if g["nombre"] == "Eighth generation")
        self.assertEqual(g["desde"], 2015)
        for litros, codigo in ((2.4, "2GD-FTV"), (2.8, "1GD-FTV")):
            self.assertTrue(any(m["litros"] == litros and m["combustible"] == "diesel" and m["turbo"] and m["codigo"] == codigo for m in g["motores"]))
        self.assertNotIn(5.0, [m["litros"] for m in g["motores"]], "5L-E es un código, no cinco litros")
        self.assertIn({"tipo": "manual", "velocidades": 6}, g["transmisiones"])
        self.assertEqual(g["traccion"], ["trasera", "4x4"])
        self.assertTrue(all("hp" not in m for m in g["motores"]), "no tomar la potencia del texto fuera del infobox")

    def test_changan(self):
        g = self.fixture("changan-cs35-plus")[0]
        self.assertEqual(g["desde"], 2018)
        self.assertEqual({m["litros"] for m in g["motores"]}, {1.4, 1.6})
        self.assertIn({"tipo": "dct", "velocidades": 7}, g["transmisiones"])
        self.assertEqual(g["traccion"], ["delantera"])

    def test_sportage_quinta(self):
        g = next(g for g in self.fixture("kia-sportage") if g["nombre"] == "Fifth generation")
        self.assertIn({"tipo": "dct", "velocidades": 7}, g["transmisiones"])
        self.assertTrue(all(m["cilindros"] == 4 for m in g["motores"]))
        self.assertTrue(any(m["combustible"] == "hibrido" for m in g["motores"]))

    def test_codigos_mazda_no_son_cilindros(self):
        for codigo in ("B3", "B5", "B6", "B8", "B3-ME", "B5-ZE", "F2", "F6", "F8"):
            motor = motores(f"1.6 L {codigo} DOHC I4")[0]
            self.assertEqual(motor["cilindros"], 4)
            self.assertEqual(motor["codigo"], codigo)
        self.assertIsNone(motores("1.6 L B6 DOHC")[0]["cilindros"])

    def test_unidades_listas_fuentes_y_ausencias(self):
        ms = motores("{{ubl|Diesel:|2,393 cc AB24 turbo 4-cylinder 110 kW<ref>999 hp</ref>|Petrol:|1.5-litre [[engine|I4]] TSI 150 hp}}")
        self.assertEqual(ms[0]["litros"], 2.4)
        self.assertEqual(ms[0]["kW"], 110)
        self.assertNotIn("hp", ms[0])
        self.assertEqual(ms[1]["hp"], 150)
        self.assertEqual(ms[1]["combustible"], "gasolina")
        self.assertTrue(ms[1]["turbo"])
        self.assertEqual(transmisiones("5/6-speed R151 manual<br>e-CVT"), [{"tipo": "manual", "velocidades": 5}, {"tipo": "manual", "velocidades": 6}, {"tipo": "e-cvt", "velocidades": None}])
        for texto, tipo, velocidades in (("7-speed dual-clutch automatic", "dct", 7), ("CVT automatic", "cvt", None),
                                         ("e-CVT automatic (PHEV)", "e-cvt", None), ("6-speed automatic (DCT)", "dct", 6),
                                         ("automatic e-CVT", "e-cvt", None)):
            self.assertEqual(transmisiones(texto), [{"tipo": tipo, "velocidades": velocidades}])
        self.assertEqual(transmisiones("CVT or 5-speed automatic"), [{"tipo": "cvt", "velocidades": None}, {"tipo": "automatica", "velocidades": 5}])
        self.assertEqual(transmisiones("CVT with manual mode"), [{"tipo": "cvt", "velocidades": None}])
        self.assertEqual(motores("1.5 L"), [{"litros": 1.5, "cilindros": None, "combustible": None, "turbo": False}])
        publicado = motores("3.6 L (3,535 cc) S38 I6")
        self.assertEqual(len(publicado), 1)
        self.assertEqual(publicado[0]["litros"], 3.6)
        self.assertEqual(publicado[0]["cilindros"], 6)
        self.assertEqual(motores("1.5 L 4A91 I4")[0]["codigo"], "4A91")
        self.assertEqual(motores("3.0 L B58B30M0 I6")[0]["codigo"], "B58B30M0")
        self.assertNotIn("codigo", motores("2.4L I4")[0])
        self.assertNotIn("codigo", motores("1.6 L Smartstream G1.6 48V I4")[0])
        liquidos = motores("{{ubl|Petrol:|1.5 L CNG I4|2.0 L I4}}")
        self.assertEqual([m["litros"] for m in liquidos], [2.0], "no heredar gasolina para un combustible no soportado")
        self.assertFalse(titulo_valido("Toyota Corolla", ["Toyota Yaris"]))
        self.assertFalse(titulo_valido("BMW M3", ["BMW M3 (E46)"]), "no atribuir todas las generaciones a un modelo que especifica una")
        self.assertTrue(titulo_valido("BMW M3 (E46)", ["BMW M3 (E46)"]))
        self.assertTrue(titulo_valido("Ford F-Series (tenth generation)", ["Ford F-Series tenth generation"]))
        self.assertEqual(limpiar("[[A|B]]<ref>falso</ref>{{unknown|999 hp}}"), "B")
        anidado = "{{módulo|{{Infobox automobile|name=Prueba|production=2001–2005|engine=1.5 L}}}}"
        self.assertEqual(generaciones(anidado)[0]["hasta"], 2005)
        historico = "{{Infobox automobile|name=Prueba|production=1896–1901|engine=1.0 L}}"
        self.assertEqual(generaciones(historico)[0]["desde"], 1896)
        self.assertEqual(generaciones(historico)[0]["hasta"], 1901)
        ev = generaciones("{{Infobox electric vehicle|name=EV|production=2020–present|motor=PMSM|powerout=150 kW}}")
        self.assertEqual(ev[0]["motores"][0]["combustible"], "electrico")
        self.assertEqual(ev[0]["motores"][0]["kW"], 150)
        self.assertEqual(motores("Electric: TZ200XSQ 150KW")[0]["codigo"], "TZ200XSQ")
        self.assertEqual([m["kW"] for m in motores("{{ubl|Electric:|100 kW motor|150 kW motor}}")], [100, 150])
        for potencia in ("110–130 kW", "110 – 130 kW", "100 kW front + 150 kW rear"):
            self.assertEqual(potencias(potencia), {}, "una cifra ambigua no se presenta como potencia única")


if __name__ == "__main__":
    unittest.main()
