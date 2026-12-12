# Archivo: backend/modulos/notificaciones/repositorio.py
"""Fachada de compatibilidad para la persistencia de la bandeja."""

from modulos.notificaciones.persistencia.bandeja import (
    eliminar_actividades,
    eliminar_token,
    eliminar_todas,
    eliminar_una,
    guardar_token,
    insertar,
    iterar_actividades,
    limpiar_historial,
    listar_notificaciones,
    marcar_leida,
    marcar_todas_leidas,
)

__all__ = [
    "eliminar_actividades",
    "eliminar_token",
    "eliminar_todas",
    "eliminar_una",
    "guardar_token",
    "insertar",
    "iterar_actividades",
    "limpiar_historial",
    "listar_notificaciones",
    "marcar_leida",
    "marcar_todas_leidas",
]
