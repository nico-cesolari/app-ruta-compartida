# Archivo: backend/modulos/mensajeria/participantes.py
"""Reglas puras para extraer participantes de chats."""

from __future__ import annotations

from typing import Any


def obtener_ids_participantes(chat: Any, tipo: str) -> tuple[str, str]:
    """Devuelve los dos participantes según el tipo de conversación."""
    if tipo == "amigo":
        return chat["usuario_1_id"], chat["usuario_2_id"]
    if tipo == "viaje":
        return chat["pasajero_id"], chat["conductor_id"]
    raise ValueError("El tipo de conversación no es válido.")
