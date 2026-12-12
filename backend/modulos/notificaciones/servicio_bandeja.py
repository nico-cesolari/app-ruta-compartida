# Archivo: backend/modulos/notificaciones/servicio_bandeja.py
"""Fachada de compatibilidad para los casos de uso de bandeja."""

from modulos.notificaciones.modelos import PushTokenBody, PushTokenBajaBody
from modulos.notificaciones.casos_uso.bandeja import (
    dar_de_baja_push_token,
    eliminar_actividades,
    eliminar_todas,
    eliminar_una,
    listar_actividades,
    listar_notificaciones,
    marcar_leida,
    marcar_todas_leidas,
    registrar_push_token,
)

__all__ = [
    "dar_de_baja_push_token",
    "eliminar_actividades",
    "eliminar_todas",
    "eliminar_una",
    "listar_actividades",
    "listar_notificaciones",
    "marcar_leida",
    "marcar_todas_leidas",
    "registrar_push_token",
    "PushTokenBody",
    "PushTokenBajaBody",
]
