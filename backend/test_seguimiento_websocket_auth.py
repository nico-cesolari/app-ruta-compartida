# Archivo: backend/test_seguimiento_websocket_auth.py
"""Pruebas de autenticación revocable en el WebSocket de seguimiento."""
from __future__ import annotations

import os

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("GOOGLE_CLIENT_ID", "seguimiento-websocket-tests")
os.environ.setdefault(
    "JWT_SECRET",
    "test-only-jwt-secret-not-for-production-0123456789-abcdef",
)

from modulos.identidad.casos_uso import sesiones
from modulos.identidad.errores import ErrorIdentidad
from modulos.viajes.rutas import seguimiento_websocket


def test_autenticacion_compartida_devuelve_mensaje_de_sesion_rechazada(monkeypatch) -> None:
    def rechazar(_token: str) -> dict:
        raise ErrorIdentidad(401, "Tu sesión fue cerrada.")

    monkeypatch.setattr(sesiones, "obtener_usuario_por_token", rechazar)

    assert sesiones.autenticar_usuario_por_token("token-revocado") == (
        None, "Tu sesión fue cerrada.",
    )


def test_websocket_delega_en_autenticacion_revocable(monkeypatch) -> None:
    usuario = {"google_id": "usuario-1"}
    recibidos = []

    def autenticar(token: str):
        recibidos.append(token)
        return usuario, None

    monkeypatch.setattr(
        seguimiento_websocket, "autenticar_usuario_por_token", autenticar,
    )

    assert seguimiento_websocket._resolver_token("access-token") == (usuario, None)
    assert recibidos == ["access-token"]


def test_websocket_propaga_rechazo_de_token_revocado(monkeypatch) -> None:
    monkeypatch.setattr(
        seguimiento_websocket, "autenticar_usuario_por_token",
        lambda _token: (None, "Tu sesión fue cerrada."),
    )

    assert seguimiento_websocket._resolver_token("access-token") == (
        None, "Tu sesión fue cerrada.",
    )

class WebSocketFake:
    def __init__(self):
        self.cierres = []
        self.enviados = []

    async def close(self, code, reason):
        self.cierres.append((code, reason))

    async def send_json(self, payload):
        self.enviados.append(payload)


def test_seguimiento_websocket_cierra_si_el_token_se_revoco(monkeypatch):
    import asyncio
    from modulos.viajes.rutas import seguimiento_websocket as canal

    socket = WebSocketFake()
    monkeypatch.setattr(
        canal, "_resolver_token",
        lambda _token: (None, "Tu sesión fue cerrada."),
    )

    resultado = asyncio.run(
        canal._revalidar_sesion(
            socket, "viaje-1",
            {"google_id": "conductor-1", "_token_websocket": "revocado"},
        )
    )

    assert resultado is False
    assert socket.cierres == [(4401, "Tu sesión fue cerrada.")]


def test_seguimiento_websocket_revalida_que_el_pasajero_conserve_la_reserva(monkeypatch):
    import asyncio
    from modulos.viajes.rutas import seguimiento_websocket as canal
    from modulos.viajes.casos_uso.seguimiento import ErrorSeguimiento

    socket = WebSocketFake()
    monkeypatch.setattr(
        canal, "_resolver_token",
        lambda _token: ({"google_id": "pasajero-1"}, None),
    )

    def sin_reserva(_viaje_id, _usuario):
        raise ErrorSeguimiento(403, "La reserva ya no está activa.")

    monkeypatch.setattr(canal, "obtener_viaje_autorizado", sin_reserva)

    resultado = asyncio.run(
        canal._revalidar_sesion(
            socket, "viaje-1",
            {"google_id": "pasajero-1", "_token_websocket": "vigente"},
        )
    )

    assert resultado is False
    assert socket.enviados == [{
        "type": "error", "message": "La reserva ya no está activa.",
    }]
    assert socket.cierres == [(4403, "La reserva ya no está activa.")]
