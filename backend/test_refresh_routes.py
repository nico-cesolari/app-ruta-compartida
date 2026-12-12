# Archivo: backend/test_refresh_routes.py
"""Pruebas del rate limit de renovación y revocación refresh."""
from __future__ import annotations

import hashlib

from starlette.requests import Request

from modulos.identidad import router_autenticacion


def _request() -> Request:
    """Crea una petición HTTP con una dirección remota fija."""
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": "POST",
        "scheme": "https",
        "server": ("api.example.com", 443),
        "client": ("203.0.113.12", 12345),
        "root_path": "",
        "path": "/auth/refresh",
        "raw_path": b"/auth/refresh",
        "query_string": b"",
        "headers": [],
    })


def test_refresh_aplica_limite_por_ip_antes_de_rotar(monkeypatch):
    llamadas = []
    renovaciones = []
    limites_token = []
    monkeypatch.setattr(
        router_autenticacion, "obtener_ip_cliente",
        lambda _request: "203.0.113.12",
    )
    monkeypatch.setattr(
        router_autenticacion, "exigir_limite_ip",
        lambda *args: llamadas.append(args),
    )
    monkeypatch.setattr(
        router_autenticacion, "exigir_limite_identificador",
        lambda *args: limites_token.append(args),
    )
    monkeypatch.setattr(
        router_autenticacion, "renovar_sesion",
        lambda token: renovaciones.append(token) or {"token": "nuevo"},
    )

    resultado = router_autenticacion.refrescar_sesion(
        router_autenticacion.RefreshSessionBody(refresh_token="r" * 60),
        _request(),
    )

    assert llamadas == [("auth_refresh", "203.0.113.12", 300, 900)]
    assert limites_token == [(
        "auth_refresh:token", hashlib.sha256(("r" * 60).encode()).hexdigest(), 10, 900,
    )]
    assert renovaciones == ["r" * 60]
    assert resultado == {"token": "nuevo"}


def test_revocar_refresh_tambien_aplica_limite_por_ip(monkeypatch):
    llamadas = []
    tokens = []
    limites_token = []
    monkeypatch.setattr(
        router_autenticacion, "obtener_ip_cliente",
        lambda _request: "203.0.113.12",
    )
    monkeypatch.setattr(
        router_autenticacion, "exigir_limite_ip",
        lambda *args: llamadas.append(args),
    )
    monkeypatch.setattr(
        router_autenticacion, "exigir_limite_identificador",
        lambda *args: limites_token.append(args),
    )
    monkeypatch.setattr(
        router_autenticacion, "revocar_refresh_token", tokens.append,
    )

    resultado = router_autenticacion.revocar_refresh(
        router_autenticacion.RevocarRefreshBody(refresh_token="r" * 60),
        _request(),
    )

    assert llamadas == [("auth_refresh_revoke", "203.0.113.12", 300, 900)]
    assert limites_token == [(
        "auth_refresh_revoke:token", hashlib.sha256(("r" * 60).encode()).hexdigest(), 20, 900,
    )]
    assert tokens == ["r" * 60]
    assert resultado["ok"] is True
