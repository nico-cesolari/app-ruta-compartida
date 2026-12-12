# Archivo: backend/test_hosts_seguridad.py
"""Configuración segura de hosts HTTP permitidos."""
from __future__ import annotations

import pytest

from modulos.observabilidad.middleware_seguridad import validar_hosts_permitidos


def test_produccion_exige_hosts_explicitos():
    with pytest.raises(RuntimeError, match="ALLOWED_HOSTS es obligatorio"):
        validar_hosts_permitidos("", "production")


def test_produccion_normaliza_y_quita_repetidos():
    assert validar_hosts_permitidos(
        " API.RUTA.COM, api.ruta.com, interno.ruta.local ",
        "production",
    ) == ["api.ruta.com", "interno.ruta.local"]


@pytest.mark.parametrize(
    "valor",
    ["*", "*.ruta.com", "https://api.ruta.com", "api.ruta.com/admin"],
)
def test_rechaza_comodines_y_urls_en_allowlist(valor):
    with pytest.raises(RuntimeError):
        validar_hosts_permitidos(valor, "production")


def test_desarrollo_y_tests_pueden_omitir_hosts():
    assert validar_hosts_permitidos("", "development") == []
    assert validar_hosts_permitidos(None, "test") == []


def test_no_acepta_comodines_tampoco_en_desarrollo():
    with pytest.raises(RuntimeError, match="comodines"):
        validar_hosts_permitidos("*", "development")
