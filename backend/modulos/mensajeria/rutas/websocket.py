# Archivo: backend/modulos/mensajeria/rutas/websocket.py
"""Router del canal WebSocket de conversaciones."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, WebSocket
from starlette.websockets import WebSocketDisconnect

from modulos.mensajeria.casos_uso.websocket import GestorWebSocketChat


def crear_router(
    usuario_actual=None, gestor_websocket: GestorWebSocketChat | None = None,
) -> APIRouter:
    """Compone el gestor responsable del ciclo de vida del canal en tiempo real."""
    gestor = gestor_websocket or GestorWebSocketChat()
    router = APIRouter()

    @router.websocket("/ws/chat/{chat_tipo}/{conversacion_id}")
    async def websocket_chat(
        websocket: WebSocket,
        chat_tipo: Literal["viaje", "amigo"],
        conversacion_id: str,
    ):
        try:
            await gestor.manejar(websocket, chat_tipo, conversacion_id)
        except WebSocketDisconnect:
            return

    return router
