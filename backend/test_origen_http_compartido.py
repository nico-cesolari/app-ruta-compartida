# Archivo: backend/test_origen_http_compartido.py
"""Pruebas de la resolución compartida de IP detrás de proxies confiables."""

from __future__ import annotations

import ipaddress

import pytest

from compartido.origen_http import (
    cargar_redes_proxy,
    es_proxy_confiable,
    resolver_ip_origen,
)


def test_no_confia_en_x_forwarded_for_si_el_origen_no_es_proxy():
    redes = cargar_redes_proxy("10.0.0.0/8", estricto=True)

    assert resolver_ip_origen(
        "203.0.113.10", "198.51.100.8", redes,
    ) == "203.0.113.10"


def test_resuelve_cadena_de_proxies_de_derecha_a_izquierda():
    redes = cargar_redes_proxy("10.0.0.0/8, 172.16.0.0/12", estricto=True)

    resultado = resolver_ip_origen(
        "10.0.0.10",
        "198.51.100.25, 172.16.0.20",
        redes,
    )

    assert resultado == "198.51.100.25"


def test_proxy_confiable_sin_forwarded_usa_la_ip_remota():
    redes = cargar_redes_proxy("10.0.0.0/8", estricto=True)

    assert resolver_ip_origen("10.0.0.10", "", redes) == "10.0.0.10"


def test_forwarded_malformado_falla_hacia_la_ip_remota():
    redes = cargar_redes_proxy("10.0.0.0/8", estricto=True)

    assert resolver_ip_origen(
        "10.0.0.10", "203.0.113.1, ip-no-valida", redes,
    ) == "10.0.0.10"


def test_cidrs_invalidos_fallan_en_modo_estricto():
    with pytest.raises(ValueError, match="Red de proxy"):
        cargar_redes_proxy("10.0.0.0/8, red-invalida", estricto=True)


def test_cidrs_invalidos_se_ignoran_en_modo_tolerante():
    redes = cargar_redes_proxy(
        "red-invalida, 10.0.0.0/8",
        estricto=False,
    )

    assert len(redes) == 1
    assert es_proxy_confiable(ipaddress.ip_address("10.0.0.10"), redes)
    assert not es_proxy_confiable(ipaddress.ip_address("192.0.2.10"), redes)


def test_ip_v6_se_normaliza_y_compara_por_version():
    redes = cargar_redes_proxy("2001:db8:1::/48", estricto=True)

    assert resolver_ip_origen(
        "2001:db8:1::10", "2001:db8:2::25", redes,
    ) == "2001:db8:2::25"


def test_proxy_ipv4_no_confia_en_una_cadena_ipv6_si_no_es_red_confiable():
    redes = cargar_redes_proxy("10.0.0.0/8", estricto=True)

    assert resolver_ip_origen(
        "10.0.0.10", "2001:db8::25", redes,
    ) == "2001:db8::25"
