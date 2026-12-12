# Archivo: backend/test_pagos_capas_compatibilidad.py
"""Verifica que las ubicaciones históricas de Pagos deleguen en sus capas."""

from importlib import import_module

from modulos.pagos.casos_uso import (
    checkout_paquetes,
    cobros_viaje,
    metodos_pago,
    paquetes,
)
from modulos.pagos.rutas import (
    checkout_paquetes as rutas_checkout,
    cobro_viaje,
    metodos as rutas_metodos,
    paquetes as rutas_paquetes,
    paquetes_operaciones,
)


def test_imports_historicos_de_casos_de_uso_conservan_el_mismo_modulo() -> None:
    assert import_module("modulos.pagos.servicio_checkout_paquetes") is checkout_paquetes
    assert import_module("modulos.pagos.servicio_cobros_viaje") is cobros_viaje
    assert import_module("modulos.pagos.servicio_metodos_pago") is metodos_pago
    assert import_module("modulos.pagos.servicio_paquetes") is paquetes


def test_imports_historicos_de_rutas_conservan_el_mismo_modulo() -> None:
    assert import_module("modulos.pagos.router_checkout_paquetes") is rutas_checkout
    assert import_module("modulos.pagos.router_cobro_viaje") is cobro_viaje
    assert import_module("modulos.pagos.router_metodos") is rutas_metodos
    assert import_module("modulos.pagos.router_paquetes") is rutas_paquetes
    assert import_module("modulos.pagos.router_paquetes_operaciones") is paquetes_operaciones


def test_integracion_de_pagos_no_depende_de_fastapi() -> None:
    from pathlib import Path

    from modulos.pagos import servicios

    archivo = Path(servicios.__file__)
    contenido = archivo.read_text(encoding="utf-8")
    assert "fastapi" not in contenido.lower()
    assert "HTTPException" not in contenido


def test_error_de_integracion_se_traduce_en_el_adaptador_http() -> None:
    from modulos.pagos.adaptadores_http import traducir_error_servicio_pago
    from modulos.pagos.errores import ErrorServicioPago

    respuesta = traducir_error_servicio_pago(
        None, ErrorServicioPago(503, "Proveedor no disponible")
    )

    assert respuesta.status_code == 503
    assert respuesta.body == b'{"detail":"Proveedor no disponible"}'



def test_adaptador_mercadopago_permite_clave_de_idempotencia_sin_reemplazar_auth():
    from modulos.pagos import servicios

    solicitud = servicios._crear_solicitud_mercadopago(
        "POST", "/v1/payments/pay-1/refunds", {"amount": 1000},
        "token-prueba", {"X-Idempotency-Key": "uuid-refund-1"},
    )

    assert solicitud.get_header("Authorization") == "Bearer token-prueba"
    clave = next(
        valor for nombre, valor in solicitud.headers.items()
        if nombre.lower() == "x-idempotency-key"
    )
    assert clave == "uuid-refund-1"


def test_adaptador_mercadopago_rechaza_headers_adicionales_no_permitidos():
    from modulos.pagos import servicios
    import pytest

    with pytest.raises(ValueError):
        servicios._crear_solicitud_mercadopago(
            "POST", "/v1/payments/pay-1/refunds", {"amount": 1000},
            "token-prueba", {"Authorization": "Bearer atacante"},
        )


def test_errores_permanentes_de_mercadopago_requieren_revision():
    import io
    import urllib.error
    import pytest
    from modulos.pagos import servicios
    from modulos.pagos.errores import ErrorServicioPago

    for codigo in (400, 402, 404, 405, 409, 415, 422):
        error_http = urllib.error.HTTPError(
            "https://api.mercadopago.com/v1/payments/pay-1/refunds",
            codigo, "invalid request", {}, io.BytesIO(b'{"sensitive":"payload"}'),
        )
        with pytest.raises(ErrorServicioPago) as error:
            servicios._traducir_error_mercadopago(error_http)
        assert error.value.codigo == 409
        assert "pendiente de revisión" in error.value.mensaje


def test_errores_transitorios_de_mercadopago_permiten_reintento():
    import io
    import urllib.error
    import pytest
    from modulos.pagos import servicios
    from modulos.pagos.errores import ErrorServicioPago

    for codigo in (401, 403, 408, 429, 500, 502, 503):
        error_http = urllib.error.HTTPError(
            "https://api.mercadopago.com/v1/payments/pay-1/refunds",
            codigo, "temporary provider error", {}, io.BytesIO(b"provider detail"),
        )
        with pytest.raises(ErrorServicioPago) as error:
            servicios._traducir_error_mercadopago(error_http)
        assert error.value.codigo == 503


def test_error_de_mercadopago_no_escribe_el_body_del_proveedor_en_logs(caplog):
    import io
    import logging
    import urllib.error
    import pytest
    from modulos.pagos import servicios
    from modulos.pagos.errores import ErrorServicioPago

    error_http = urllib.error.HTTPError(
        "https://api.mercadopago.com/v1/payments/pay-1/refunds",
        400, "invalid request", {}, io.BytesIO(b"secret-provider-body"),
    )
    with caplog.at_level(logging.WARNING, logger="ruta"):
        with pytest.raises(ErrorServicioPago):
            servicios._traducir_error_mercadopago(error_http)
    assert "secret-provider-body" not in caplog.text
