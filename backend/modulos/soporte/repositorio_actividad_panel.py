# Archivo: backend/modulos/soporte/repositorio_actividad_panel.py
"""Fachada de compatibilidad para consultas del panel de actividad."""

from modulos.soporte.persistencia.actividad_panel import (
    listar_actividad,
    listar_notificaciones,
)

__all__ = ["listar_actividad", "listar_notificaciones"]
