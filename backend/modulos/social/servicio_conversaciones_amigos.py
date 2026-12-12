# Archivo: backend/modulos/social/servicio_conversaciones_amigos.py
"""Fachada de compatibilidad para conversaciones directas de amistades."""

from modulos.social.casos_uso.conversaciones_amigos import (
    obtener_o_crear_chat_amigos,
    son_amigos,
)

__all__ = ["obtener_o_crear_chat_amigos", "son_amigos"]
