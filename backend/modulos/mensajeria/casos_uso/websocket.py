# Archivo: backend/modulos/mensajeria/casos_uso/websocket.py
"""Caso de uso del ciclo de vida de conexiones WebSocket de chat."""
from __future__ import annotations

import asyncio
import time
from typing import Any, Protocol

from fastapi import HTTPException, WebSocket

from compartido.persistencia import conexion
from modulos.identidad.api import (
    autenticar_usuario_por_token, autenticar_websocket,
    exigir_limite_eventos_websocket, exigir_limite_identificador,
)
from modulos.mensajeria.persistencia.conversaciones import buscar_participantes
from modulos.mensajeria.tiempo_real import hub_chat
from modulos.social.api import bloqueo_activo, son_amigos
from modulos.viajes.api import ahora_iso


class ConexionWebSocket(Protocol):
    """Puerto mínimo que necesita el caso de uso para operar el canal."""

    async def accept(self) -> None: ...
    async def receive_json(self) -> Any: ...
    async def send_json(self, datos: Any) -> None: ...
    async def close(self, code: int, reason: str) -> None: ...


class GestorWebSocketChat:
    """Controlador de autenticación, autorización y ciclo de conexión en tiempo real."""

    def __init__(
        self, abrir_conexion=None, buscar_chat=None, resolver_usuario=None,
        consultar_bloqueo=None, consultar_amistad=None, hub=None, reloj=None,
        exigir_limite_eventos=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._buscar_chat = buscar_chat or buscar_participantes
        self._resolver_usuario = resolver_usuario or _resolver_usuario
        self._consultar_bloqueo = consultar_bloqueo or bloqueo_activo
        self._consultar_amistad = consultar_amistad or son_amigos
        self._hub = hub or hub_chat
        self._reloj = reloj or ahora_iso
        self._exigir_limite_eventos = exigir_limite_eventos or _exigir_limite_eventos_chat

    async def manejar(self, websocket: ConexionWebSocket, tipo: str, conversacion_id: str) -> None:
        await websocket.accept()
        usuario = await _autenticar_usuario(websocket, self._resolver_usuario)
        if usuario:
            try:
                await asyncio.to_thread(
                    _exigir_limite_conexiones_chat, str(usuario["google_id"]),
                )
            except HTTPException:
                await _cerrar(websocket, 4429, "Demasiadas conexiones al chat")
                return
            except Exception:
                await _cerrar(websocket, 1011, "No se pudo validar el límite de conexiones")
                return
            await _mantener_conexion(websocket, tipo, conversacion_id, usuario, self)


async def manejar_websocket_chat(
    websocket: WebSocket, tipo: str, conversacion_id: str
) -> None:
    """Fachada compatible del endpoint WebSocket."""
    await GestorWebSocketChat().manejar(websocket, tipo, conversacion_id)


async def _mantener_conexion(
    websocket: WebSocket, tipo: str, conversacion_id: str,
    usuario: dict, gestor: GestorWebSocketChat | None = None,
) -> None:
    destino = gestor or GestorWebSocketChat()
    usuario_id = str(usuario["google_id"])
    otro = await _registrar_si_autorizado(
        websocket, tipo, conversacion_id, usuario_id, destino,
    )
    if not otro:
        return
    try:
        await _enviar_confirmacion(websocket, tipo, conversacion_id, usuario_id)
        await _procesar_eventos(
            websocket, tipo, conversacion_id, usuario, usuario_id, otro, destino,
        )
    except (ValueError, TypeError):
        await _cerrar(websocket, 4400, "Mensaje inválido")
    finally:
        destino._hub.quitar(tipo, conversacion_id, websocket)


async def _autenticar_usuario(websocket: WebSocket, resolver=None) -> dict | None:
    """Fachada compatible que delega la validación común de sockets."""
    return await autenticar_websocket(websocket, resolver or _resolver_usuario)

def _resolver_usuario(token: str) -> tuple[dict | None, str | None]:
    return autenticar_usuario_por_token(token)


def _exigir_limite_conexiones_chat(usuario_id: str) -> None:
    """Conserva un límite distribuido de nuevas conexiones por usuario."""
    exigir_limite_identificador("websocket_chat_conexiones", usuario_id, 20, 60)


def _exigir_limite_eventos_chat(usuario_id: str) -> None:
    """Limita tramas por usuario en memoria para evitar I/O SQL por mensaje."""
    exigir_limite_eventos_websocket("websocket_chat_eventos", usuario_id, 120, 60)


async def _registrar_si_autorizado(
    websocket: WebSocket, tipo: str, conversacion_id: str, usuario_id: str,
    gestor: GestorWebSocketChat | None = None,
) -> str | None:
    destino = gestor or GestorWebSocketChat()
    with destino._abrir_conexion() as con:
        resultado = destino._buscar_chat(con, tipo, conversacion_id)
        motivo = _motivo_acceso(
            con, tipo, resultado, usuario_id,
            destino._consultar_bloqueo, destino._consultar_amistad,
        )
        otro = _otro_participante(resultado, usuario_id)
    if motivo:
        await _cerrar(websocket, motivo[0], motivo[1])
        return None
    destino._hub.registrar(tipo, conversacion_id, usuario_id, websocket)
    return otro


def _otro_participante(resultado, usuario_id: str) -> str | None:
    if not resultado:
        return None
    participantes = resultado[1]
    return participantes[1] if participantes[0] == usuario_id else participantes[0]


def _motivo_acceso(
    con, tipo: str, resultado, usuario_id: str,
    consultar_bloqueo=None, consultar_amistad=None,
):
    bloqueado = bloqueo_activo if consultar_bloqueo is None else consultar_bloqueo
    amigos = son_amigos if consultar_amistad is None else consultar_amistad
    if not resultado:
        return 4404, "Conversación no encontrada"
    _, participantes = resultado
    if usuario_id not in participantes:
        return 4403, "No tenés acceso a esta conversación"
    otro = _otro_participante(resultado, usuario_id)
    if bloqueado(con, usuario_id, otro):
        return 4403, "La conversación está bloqueada"
    if tipo == "amigo" and not amigos(con, usuario_id, otro):
        return 4403, "Solo podés abrir el chat de una amistad activa"
    return None


async def _enviar_confirmacion(
    websocket: WebSocket, tipo: str, conversacion_id: str, usuario_id: str
) -> None:
    await websocket.send_json({
        "type": "auth", "conversation_id": conversacion_id,
        "chat_tipo": tipo, "user_id": usuario_id,
    })


async def _procesar_eventos(
    websocket: WebSocket, tipo: str, conversacion_id: str,
    usuario: dict, usuario_id: str, otro: str,
    gestor: GestorWebSocketChat | None = None,
) -> None:
    destino = gestor or GestorWebSocketChat()
    proxima_revalidacion = time.monotonic() + 60
    while True:
        try:
            evento = await asyncio.wait_for(websocket.receive_json(), timeout=60)
        except asyncio.TimeoutError:
            if not await _revalidar_sesion_websocket(
                websocket, tipo, conversacion_id, usuario, usuario_id, destino,
            ):
                return
            proxima_revalidacion = time.monotonic() + 60
            continue
        # Revalidar también en conexiones continuamente activas: un flujo de
        # mensajes no debe mantener vivo un token expirado o revocado.
        if time.monotonic() >= proxima_revalidacion:
            if not await _revalidar_sesion_websocket(
                websocket, tipo, conversacion_id, usuario, usuario_id, destino,
            ):
                return
            proxima_revalidacion = time.monotonic() + 60
        try:
            await asyncio.to_thread(destino._exigir_limite_eventos, usuario_id)
        except HTTPException:
            await _cerrar(websocket, 4429, "Alcanzaste el límite de actividad del chat")
            return
        except Exception:
            await _cerrar(websocket, 1011, "No se pudo validar el límite de actividad")
            return
        await _procesar_evento(
            websocket, tipo, conversacion_id, evento, usuario,
            usuario_id, otro, destino,
        )


async def _revalidar_sesion_websocket(
    websocket: ConexionWebSocket, tipo: str, conversacion_id: str, usuario: dict,
    usuario_id: str, gestor: GestorWebSocketChat,
) -> bool:
    """Revalida expiración/revocación y autorización del chat en conexiones largas."""
    token = usuario.get("_token_websocket")
    if not isinstance(token, str) or not token:
        await _cerrar(websocket, 4401, "Falta token para revalidar la sesión")
        return False
    try:
        actual, motivo = gestor._resolver_usuario(token)
    except Exception:
        actual, motivo = None, "No se pudo validar la sesión"
    if motivo or not isinstance(actual, dict) or actual.get("google_id") != usuario_id:
        await _cerrar(websocket, 4401, motivo or "La sesión ya no es válida")
        return False
    try:
        with gestor._abrir_conexion() as con:
            resultado = gestor._buscar_chat(con, tipo, conversacion_id)
            acceso = _motivo_acceso(
                con, tipo, resultado, usuario_id,
                gestor._consultar_bloqueo, gestor._consultar_amistad,
            )
    except Exception:
        await _cerrar(websocket, 4401, "No se pudo revalidar el acceso al chat")
        return False
    if acceso:
        await _cerrar(websocket, acceso[0], acceso[1])
        return False
    return True


async def _procesar_evento(
    websocket: WebSocket, tipo: str, conversacion_id: str, evento,
    usuario: dict, usuario_id: str, otro: str,
    gestor: GestorWebSocketChat | None = None,
) -> None:
    if not isinstance(evento, dict):
        return
    if evento.get("type") == "ping":
        reloj = ahora_iso if gestor is None else gestor._reloj
        await websocket.send_json({"type": "pong", "timestamp": reloj()})
    if evento.get("type") == "typing":
        hub = hub_chat if gestor is None else gestor._hub
        await _notificar_escritura(
            tipo, conversacion_id, usuario, usuario_id, otro, evento, hub,
        )


async def _notificar_escritura(
    tipo: str, conversacion_id: str, usuario: dict,
    usuario_id: str, otro: str, evento: dict, hub=None,
) -> None:
    destino = hub_chat if hub is None else hub
    await destino.enviar_a_usuario(
        tipo, conversacion_id, otro,
        {
            "type": "typing", "conversation_id": conversacion_id,
            "user_id": usuario_id, "nombre": usuario.get("nombre") or "Tu contacto",
            "active": bool(evento.get("active")),
        },
    )


async def _cerrar(websocket: WebSocket, codigo: int, motivo: str) -> None:
    try:
        await websocket.close(code=codigo, reason=motivo)
    except RuntimeError:
        return
