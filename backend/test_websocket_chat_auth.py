# Archivo: backend/test_websocket_chat_auth.py
"""Regresiones del rechazo seguro de autenticación en WebSocket de chat."""
from __future__ import annotations

import asyncio

from modulos.mensajeria.casos_uso.websocket import _autenticar_usuario


class WebSocketFalso:
    def __init__(self, autenticacion) -> None:
        self.autenticacion = autenticacion
        self.cierres = []

    async def receive_json(self):
        return self.autenticacion

    async def close(self, code: int, reason: str) -> None:
        self.cierres.append((code, reason))


def test_rechaza_respuesta_de_autenticacion_sin_usuario_ni_motivo() -> None:
    async def escenario() -> None:
        websocket = WebSocketFalso({"token": "token-valido"})
        usuario = await _autenticar_usuario(websocket, lambda _token: (None, None))

        assert usuario is None
        assert websocket.cierres == [(4401, "No se pudo validar la sesión")]

    asyncio.run(escenario())


def test_rechaza_respuesta_de_autenticacion_con_motivo() -> None:
    async def escenario() -> None:
        websocket = WebSocketFalso({"token": "token-revocado"})
        usuario = await _autenticar_usuario(
            websocket, lambda _token: (None, "Tu sesión fue cerrada."),
        )

        assert usuario is None
        assert websocket.cierres == [(4401, "Tu sesión fue cerrada.")]

    asyncio.run(escenario())


def test_cierra_el_socket_si_el_resolvedor_falla() -> None:
    async def escenario() -> None:
        websocket = WebSocketFalso({"token": "token-valido"})

        def resolver(_token: str):
            raise OSError("persistencia no disponible")

        usuario = await _autenticar_usuario(websocket, resolver)

        assert usuario is None
        assert websocket.cierres == [(4401, "No se pudo validar la sesión")]

    asyncio.run(escenario())


def test_devuelve_usuario_autenticado_sin_cerrar_socket() -> None:
    async def escenario() -> None:
        websocket = WebSocketFalso({"token": "token-valido"})
        usuario_esperado = {"google_id": "usuario-1"}

        usuario = await _autenticar_usuario(
            websocket, lambda _token: (usuario_esperado, None),
        )

        assert usuario is usuario_esperado
        assert websocket.cierres == []

    asyncio.run(escenario())


def test_rechaza_frame_sin_token_antes_de_resolver() -> None:
    async def escenario() -> None:
        websocket = WebSocketFalso({"type": "auth"})

        def resolver(_token: str):
            raise AssertionError("No debe consultar un token ausente")

        usuario = await _autenticar_usuario(websocket, resolver)

        assert usuario is None
        assert websocket.cierres == [(4401, "Falta token")]

    asyncio.run(escenario())

def test_rechaza_usuario_autenticado_sin_identificador() -> None:
    async def escenario() -> None:
        websocket = WebSocketFalso({"token": "token-valido"})
        usuario = await _autenticar_usuario(websocket, lambda _token: ({"email": "a@b.com"}, None))

        assert usuario is None
        assert websocket.cierres == [(4401, "No se pudo validar la sesión")]

    asyncio.run(escenario())

def test_limita_eventos_websocket_y_cierra_con_codigo_4429(monkeypatch) -> None:
    from fastapi import HTTPException
    from modulos.mensajeria.casos_uso.websocket import (
        GestorWebSocketChat,
        _procesar_eventos,
    )

    class WebSocketEventos:
        def __init__(self):
            self.recibidos = 0
            self.enviados = []
            self.cierres = []

        async def receive_json(self):
            self.recibidos += 1
            return {"type": "ping"}

        async def send_json(self, datos):
            self.enviados.append(datos)

        async def close(self, code, reason):
            self.cierres.append((code, reason))

    llamadas = []

    def exigir_limite(usuario_id):
        llamadas.append(usuario_id)
        if len(llamadas) > 1:
            raise HTTPException(429, "Límite excedido")

    monkeypatch.setattr(
        "modulos.mensajeria.casos_uso.websocket.time.monotonic",
        lambda: 0,
    )
    websocket = WebSocketEventos()
    gestor = GestorWebSocketChat(
        exigir_limite_eventos=exigir_limite,
        reloj=lambda: "2026-11-23T12:00:00.000000Z",
    )

    asyncio.run(
        _procesar_eventos(
            websocket, "viaje", "chat-1",
            {"google_id": "usuario-1"}, "usuario-1", "usuario-2", gestor,
        )
    )

    assert llamadas == ["usuario-1", "usuario-1"]
    assert websocket.enviados == [{
        "type": "pong", "timestamp": "2026-11-23T12:00:00.000000Z",
    }]
    assert websocket.cierres == [
        (4429, "Alcanzaste el límite de actividad del chat"),
    ]


def test_admision_distribuida_de_conexiones_chat(monkeypatch):
    from modulos.mensajeria.casos_uso import websocket as canal

    llamadas = []
    monkeypatch.setattr(
        canal, "exigir_limite_identificador",
        lambda *args: llamadas.append(args),
    )

    canal._exigir_limite_conexiones_chat("usuario-chat")

    assert llamadas == [("websocket_chat_conexiones", "usuario-chat", 20, 60)]

