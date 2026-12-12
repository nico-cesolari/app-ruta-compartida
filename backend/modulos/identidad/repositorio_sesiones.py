# Archivo: backend/modulos/identidad/repositorio_sesiones.py
"""Fachada temporal de compatibilidad para la persistencia de sesiones."""
from modulos.identidad.persistencia.sesiones import (
    DURACION_REFRESH_SEGUNDOS,
    crear_refresh_token,
    revocar_refresh_token,
    revocar_todas_las_sesiones,
    rotar_refresh_token,
)

__all__ = [
    "DURACION_REFRESH_SEGUNDOS",
    "crear_refresh_token",
    "revocar_refresh_token",
    "revocar_todas_las_sesiones",
    "rotar_refresh_token",
]
