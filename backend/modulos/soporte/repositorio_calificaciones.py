# Archivo: backend/modulos/soporte/repositorio_calificaciones.py
"""Fachada de compatibilidad para consultas de calificaciones."""
from modulos.soporte.persistencia.calificaciones import (
    _filtro_busqueda,
    listar_calificaciones,
)

__all__ = ["_filtro_busqueda", "listar_calificaciones"]
