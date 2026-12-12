# Archivo: backend/modulos/social/casos_uso/conversaciones_amigos.py
"""Casos de uso para conversaciones directas entre amistades."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from compartido.persistencia import bloquear_recurso
from modulos.social.persistencia import amistades as repositorio


class GestorConversacionesAmigos:
    """Gestiona el agregado de conversaciones directas entre dos amistades."""

    def __init__(self, bloquear=None, repositorio_chat=None, crear_id=None, reloj=None):
        self._bloquear = bloquear or bloquear_recurso
        self._repositorio = repositorio_chat or repositorio
        self._crear_id = crear_id or (lambda: uuid.uuid4().hex)
        self._reloj = reloj or _ahora_iso

    def obtener_o_crear(self, con, usuario_a: str, usuario_b: str) -> str:
        primero, segundo = sorted((usuario_a, usuario_b))
        self._bloquear(con, f"chat-amigos:{primero}:{segundo}")
        conversacion = self._repositorio.obtener_conversacion_amigos(con, primero, segundo)
        if conversacion:
            return str(conversacion["id"])
        return self._crear(con, primero, segundo)

    def _crear(self, con, primero: str, segundo: str) -> str:
        conversacion_id = self._crear_id()
        self._repositorio.insertar_conversacion_amigos(
            con, conversacion_id, primero, segundo, self._reloj()
        )
        return conversacion_id


def obtener_o_crear_chat_amigos(con, usuario_a: str, usuario_b: str) -> str:
    """Fachada compatible para obtener o crear el chat de una amistad."""
    return GestorConversacionesAmigos().obtener_o_crear(con, usuario_a, usuario_b)


def son_amigos(con, usuario_a: str, usuario_b: str) -> bool:
    """Devuelve si ambos usuarios tienen una amistad aceptada."""
    primero, segundo = sorted((usuario_a, usuario_b))
    return repositorio.son_amigos(con, primero, segundo)


def _ahora_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
