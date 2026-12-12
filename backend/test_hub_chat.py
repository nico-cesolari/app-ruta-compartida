# Archivo: backend/test_hub_chat.py
"""Regresiones del hub WebSocket de chat en memoria."""
from __future__ import annotations

import asyncio

from modulos.mensajeria.tiempo_real import HubChat


class WebSocketFalso:
    def __init__(self, falla: bool = False) -> None:
        self.eventos = []
        self.falla = falla

    async def send_json(self, evento: dict) -> None:
        if self.falla:
            raise RuntimeError("socket cerrado")
        self.eventos.append(evento)


def test_hub_envia_solo_al_usuario_destinatario() -> None:
    async def escenario() -> None:
        hub = HubChat()
        socket_a = WebSocketFalso()
        socket_b = WebSocketFalso()
        hub.registrar("viaje", "conversacion-1", "usuario-a", socket_a)
        hub.registrar("viaje", "conversacion-1", "usuario-b", socket_b)

        enviado = await hub.enviar_a_usuario(
            "viaje", "conversacion-1", "usuario-b", {"type": "typing"},
        )

        assert enviado is True
        assert socket_a.eventos == []
        assert socket_b.eventos == [{"type": "typing"}]

    asyncio.run(escenario())


def test_hub_difunde_sin_incluir_al_usuario_excluido() -> None:
    async def escenario() -> None:
        hub = HubChat()
        socket_a = WebSocketFalso()
        socket_b = WebSocketFalso()
        hub.registrar("amigo", "conversacion-2", "usuario-a", socket_a)
        hub.registrar("amigo", "conversacion-2", "usuario-b", socket_b)

        await hub.difundir(
            "amigo", "conversacion-2", {"type": "evento"},
            excluir_usuario_id="usuario-a",
        )

        assert socket_a.eventos == []
        assert socket_b.eventos == [{"type": "evento"}]

    asyncio.run(escenario())


def test_hub_elimina_sockets_que_fallan_al_enviar() -> None:
    async def escenario() -> None:
        hub = HubChat()
        socket_caido = WebSocketFalso(falla=True)
        socket_activo = WebSocketFalso()
        hub.registrar("viaje", "conversacion-3", "usuario-a", socket_caido)
        hub.registrar("viaje", "conversacion-3", "usuario-a", socket_activo)

        enviado = await hub.enviar_a_usuario(
            "viaje", "conversacion-3", "usuario-a", {"type": "typing"},
        )

        assert enviado is True
        assert socket_activo.eventos == [{"type": "typing"}]
        await hub.difundir("viaje", "conversacion-3", {"type": "ping"})
        assert socket_caido not in [
            socket for _, socket in hub._conexiones[("viaje", "conversacion-3")]
        ]

    asyncio.run(escenario())


def test_hub_quita_solo_la_conexion_indicada() -> None:
    async def escenario() -> None:
        hub = HubChat()
        socket_a = WebSocketFalso()
        socket_b = WebSocketFalso()
        hub.registrar("viaje", "conversacion-4", "usuario-a", socket_a)
        hub.registrar("viaje", "conversacion-4", "usuario-a", socket_b)

        hub.quitar("viaje", "conversacion-4", socket_a)

        assert hub._conexiones[("viaje", "conversacion-4")] == [
            ("usuario-a", socket_b),
        ]

    asyncio.run(escenario())
