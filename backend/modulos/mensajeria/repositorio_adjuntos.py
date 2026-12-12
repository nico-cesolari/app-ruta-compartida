# Archivo: backend/modulos/mensajeria/repositorio_adjuntos.py
"""Fachada de compatibilidad para la persistencia de adjuntos y reportes."""

from modulos.mensajeria.persistencia.adjuntos import (
    existe_reporte,
    insertar_mensaje,
    insertar_reporte,
    obtener_conversacion,
    obtener_mensaje,
)

__all__ = [
    "existe_reporte",
    "insertar_mensaje",
    "insertar_reporte",
    "obtener_conversacion",
    "obtener_mensaje",
]
