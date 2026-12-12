# Archivo: backend/modulos/social/servicios.py
"""Fachada explícita de compatibilidad para servicios históricos de Social."""
from .casos_uso.conversaciones_amigos import (
    obtener_o_crear_chat_amigos,
    son_amigos,
)

__all__ = ["obtener_o_crear_chat_amigos", "son_amigos"]
