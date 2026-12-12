# Archivo: backend/modulos/viajes/repositorio_calificaciones.py
"""Fachada de compatibilidad para la persistencia de calificaciones."""

from modulos.viajes.persistencia.calificaciones import (
    VENTANA_CALIFICACION_DIAS,
    calificaciones_pendientes,
    insertar_calificacion,
    ya_califico,
)

__all__ = [
    "VENTANA_CALIFICACION_DIAS",
    "calificaciones_pendientes",
    "insertar_calificacion",
    "ya_califico",
]
