# Archivo: backend/test_dinero.py
"""Pruebas de conversión monetaria decimal a centavos enteros."""

import pytest
from types import SimpleNamespace

from compartido.dinero import (
    a_centavos, centavos_o_legacy, desde_centavos, formatear_importe,
    formatear_para_proveedor,
)
from compartido.moneda import (
    registrar_adaptador, obtener_adaptador, moneda_activa,
    validar_moneda_activa,
)


@pytest.mark.parametrize(
    ("valor", "esperado"),
    [
        ("0", 0),
        ("0.01", 1),
        ("0.10", 10),
        ("1.25", 125),
        ("1500", 150000),
        ("0.005", 1),
        ("0.004", 0),
        (0.1 + 0.2, 30),
    ],
)
def test_a_centavos_redondea_y_no_usa_aritmetica_binaria(valor, esperado):
    assert a_centavos(valor) == esperado


def test_centavos_retorna_importe_publico_en_pesos():
    assert desde_centavos(150025) == 1500.25


def test_centavos_legacy_migra_valores_historicos_y_respeta_el_canonico():
    assert centavos_o_legacy(0, 1250.50) == 125050
    assert centavos_o_legacy(125050, 999.99) == 125050


@pytest.mark.parametrize("valor", ["NaN", "Infinity", "-Infinity", "no-es-numero"])
def test_rechaza_importes_invalidos(valor):
    with pytest.raises(ValueError):
        a_centavos(valor)


def test_rechaza_importes_negativos_por_defecto():
    with pytest.raises(ValueError, match="negativo"):
        a_centavos("-0.01")



class AdaptadorSinDecimales:
    codigo = "TST"
    nombre = "Moneda de prueba"
    simbolo = "T$"
    decimales = 0

    def a_unidades_menores(self, importe, *, permitir_negativo=False):
        from decimal import Decimal, ROUND_HALF_UP

        valor = Decimal(str(importe))
        if valor < 0 and not permitir_negativo:
            raise ValueError("El importe no puede ser negativo.")
        return int(valor.quantize(Decimal("1"), rounding=ROUND_HALF_UP))

    def desde_unidades_menores(self, importe):
        from decimal import Decimal

        return Decimal(str(importe))

    def formatear(self, importe, *, incluir_codigo=False):
        prefijo = self.codigo if incluir_codigo else self.simbolo
        return f"{prefijo} {importe}"


def test_fachada_dinero_delega_todas_las_conversiones_en_el_adapter_seleccionado():
    registrar_adaptador(AdaptadorSinDecimales())

    assert a_centavos("12.5", codigo="TST") == 13
    assert desde_centavos(125, codigo="TST") == 125.0
    assert formatear_importe(125, codigo="TST") == "T$ 125"
    assert formatear_importe(125, codigo="TST", incluir_codigo=True) == "TST 125"
    assert formatear_para_proveedor(125, codigo="TST") == 125.0
    assert centavos_o_legacy(None, "12.5", codigo="TST") == 13


def test_moneda_activa_se_puede_configurar_por_entorno_sin_alterar_importes_explicitos(monkeypatch):
    registrar_adaptador(AdaptadorSinDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "TST")

    assert moneda_activa() == "TST"
    assert obtener_adaptador().codigo == "TST"
    assert obtener_adaptador("ARS").codigo == "ARS"
    assert a_centavos("12.5") == 13
    assert a_centavos("12.50", codigo="ARS") == 1250

def test_validar_moneda_activa_rechaza_adapter_ausente_al_arrancar(monkeypatch):
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "XYZ")
    with pytest.raises(RuntimeError, match="MONEDA_CODIGO_ACTIVA=XYZ"):

        validar_moneda_activa()

@pytest.mark.parametrize("codigo", ["US", "ÁRS", "A1S"])
def test_registro_rechaza_codigos_que_no_son_iso_ascii_de_tres_letras(codigo):
    adapter = SimpleNamespace(
        codigo=codigo, decimales=2,
        a_unidades_menores=lambda importe, **kwargs: 0,
        desde_unidades_menores=lambda importe: 0,
        formatear=lambda importe, **kwargs: "0",
    )
    with pytest.raises(ValueError, match="tres letras ASCII ISO 4217"):
        registrar_adaptador(adapter)


@pytest.mark.parametrize("decimales", [True, -1, 5, 2.0])
def test_registro_rechaza_precision_fuera_del_contrato(decimales):
    adapter = SimpleNamespace(
        codigo="BAD", decimales=decimales,
        a_unidades_menores=lambda importe, **kwargs: 0,
        desde_unidades_menores=lambda importe: 0,
        formatear=lambda importe, **kwargs: "0",
    )
    with pytest.raises(ValueError, match="entero entre 0 y 4"):
        registrar_adaptador(adapter)


def test_registro_rechaza_adapters_sin_metodos_del_contrato():
    adapter = SimpleNamespace(codigo="BAD", decimales=2)
    with pytest.raises(ValueError, match="a_unidades_menores"):
        registrar_adaptador(adapter)

def test_fachada_dinero_mantiene_ars_como_adapter_predeterminado():
    assert a_centavos("1") == 100
    assert desde_centavos(100) == 1.0
    assert formatear_importe(100) == "$ 1,00"
    assert formatear_para_proveedor(100) == 1.0
