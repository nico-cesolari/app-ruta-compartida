# Archivo: backend/test_politicas_enlaces_pago.py
"""Pruebas de seguridad para enlaces externos de Mercado Pago."""

import pytest

from modulos.pagos.politicas_enlaces import es_enlace_mercado_pago_seguro


@pytest.mark.parametrize(
    "url",
    [
        "https://link.mercadopago.com.ar/ruta-compartida",
        "https://www.mercadopago.com.ar/checkout/v1",
        "https://mpago.la/abc123",
        "HTTPS://LINK.MERCADOPAGO.COM.AR/ruta",
    ],
)
def test_acepta_enlaces_https_de_dominios_permitidos(url):
    assert es_enlace_mercado_pago_seguro(url) is True


@pytest.mark.parametrize(
    "url",
    [
        "",
        "http://link.mercadopago.com.ar/ruta",
        "https://mercadopago.com.ar/ruta",
        "https://link.mercadopago.com.ar.evil.example/ruta",
        "https://link.mercadopago.com.ar@evil.example/ruta",
        "https://link.mercadopago.com.ar",
        "https://link.mercadopago.com.ar:8443/ruta",
        "javascript:alert(1)",
        None,
        123,
    ],
)
def test_rechaza_enlaces_que_no_cumplen_la_politica(url):
    assert es_enlace_mercado_pago_seguro(url) is False
