# Archivo: backend/modulos/observabilidad/origen_http.py
"""Resolución del origen HTTP respetando proxies explícitamente confiables."""
from __future__ import annotations

import os

from compartido.origen_http import (
    cargar_redes_proxy,
    es_proxy_confiable,
    resolver_ip_origen,
)


def _redes_proxy_confiables():
    """Carga de forma tolerante: un CIDR inválido nunca se considera confiable."""
    return cargar_redes_proxy(
        os.getenv("TRUSTED_PROXY_IPS", ""),
        estricto=False,
    )


def _es_proxy_confiable(direccion, redes) -> bool:
    """Fachada local del helper común para consumidores internos."""
    return es_proxy_confiable(direccion, redes)


def obtener_ip_origen(scope: dict) -> str | None:
    """Devuelve la IP cliente sin confiar en cabeceras de proxies desconocidos."""
    cliente = scope.get("client")
    if not cliente or not cliente[0]:
        return None

    cadena = next(
        (
            valor.decode("latin-1", errors="ignore")
            for nombre, valor in scope.get("headers", [])
            if nombre.lower() == b"x-forwarded-for"
        ),
        "",
    )
    redes = _redes_proxy_confiables()
    return resolver_ip_origen(str(cliente[0]), cadena, redes)
