# Archivo: backend/modulos/mensajeria/ubicaciones.py
"""Fachada de compatibilidad para la ubicación compartida."""
from modulos.mensajeria.router_ubicaciones import crear_router
from modulos.mensajeria.servicio_ubicaciones import (
    MARCADOR_LIVE,
    MARCADOR_UBICACION,
    MAX_HORAS,
    ahora,
    expirar_sesiones,
    finalizar_sesiones_de_viaje,
    iso,
)

__all__ = [
    "MARCADOR_LIVE", "MARCADOR_UBICACION", "MAX_HORAS",
    "ahora", "expirar_sesiones", "finalizar_sesiones_de_viaje",
    "iso", "crear_router",
]
