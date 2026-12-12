# Archivo: backend/chat_ubicaciones.py
"""Fachada de compatibilidad para la ubicación compartida en chats."""
from modulos.mensajeria.ubicaciones import (
    MARCADOR_UBICACION,
    MARCADOR_LIVE,
    MAX_HORAS,
    ahora,
    iso,
    finalizar_sesiones_de_viaje,
    crear_router,
)

__all__ = [
    "MARCADOR_UBICACION",
    "MARCADOR_LIVE",
    "MAX_HORAS",
    "ahora",
    "iso",
    "finalizar_sesiones_de_viaje",
    "crear_router",
]
