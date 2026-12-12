# Archivo: backend/modulos/identidad/websocket.py
"""Autenticación común para canales WebSocket de Identidad."""
from __future__ import annotations

import asyncio
from typing import Any, Callable, Protocol

from starlette.websockets import WebSocketDisconnect


class ConexionAutenticacionWebSocket(Protocol):
    """Puerto mínimo para autenticar conexiones WebSocket."""

    async def receive_json(self) -> Any: ...
    async def close(self, code: int, reason: str) -> None: ...


async def autenticar_websocket(
    websocket: ConexionAutenticacionWebSocket,
    resolver: Callable[[str], tuple[dict | None, str | None]],
    timeout_segundos: float = 8,
) -> dict | None:
    """Valida token y estructura de usuario antes de permitir el uso del canal.

    Todas las conexiones exigen un google_id no vacío y se cierran ante
    respuestas incompletas, tokens rechazados o errores de la capa de identidad.
    """
    try:
        autenticacion = await asyncio.wait_for(
            websocket.receive_json(),
            timeout=timeout_segundos,
        )
    except (asyncio.TimeoutError, ValueError, TypeError, WebSocketDisconnect):
        await cerrar_websocket(websocket, 4401, "Falta autenticación")
        return None

    token = autenticacion.get("token") if isinstance(autenticacion, dict) else None
    if not isinstance(token, str) or not token.strip():
        await cerrar_websocket(websocket, 4401, "Falta token")
        return None

    try:
        resultado = resolver(token.strip())
        usuario, motivo = resultado
    except Exception:
        await cerrar_websocket(websocket, 4401, "No se pudo validar la sesión")
        return None

    usuario_id = usuario.get("google_id") if isinstance(usuario, dict) else None
    if motivo or not isinstance(usuario_id, str) or not usuario_id.strip():
        await cerrar_websocket(
            websocket,
            4401,
            motivo or "No se pudo validar la sesión",
        )
        return None

    autenticado = dict(usuario)
    autenticado["_token_websocket"] = token.strip()
    return autenticado


async def cerrar_websocket(
    websocket: ConexionAutenticacionWebSocket,
    codigo: int,
    motivo: str,
) -> None:
    """Cierra el canal sin propagar errores de sockets ya desconectados."""
    try:
        await websocket.close(code=codigo, reason=motivo)
    except (RuntimeError, WebSocketDisconnect):
        return
