# Archivo: backend/modulos/social/api.py
"""Contrato público de integración del módulo Social."""
from .casos_uso.bloqueos import bloqueo_activo
from .casos_uso.conversaciones_amigos import (
    obtener_o_crear_chat_amigos,
    son_amigos,
)
from .limpieza_cuenta import (
    eliminar_conversaciones_amigos_de_cuenta,
    eliminar_datos_de_cuenta,
)

__all__ = [
    "obtener_o_crear_chat_amigos",
    "son_amigos",
    "bloqueo_activo",
    "eliminar_conversaciones_amigos_de_cuenta",
    "eliminar_datos_de_cuenta",
]
