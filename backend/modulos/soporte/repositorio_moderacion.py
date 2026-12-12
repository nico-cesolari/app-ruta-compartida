# Archivo: backend/modulos/soporte/repositorio_moderacion.py
"""Fachada de compatibilidad para moderación de Soporte."""

from modulos.soporte.persistencia.moderacion import (
    existe_reporte,
    guardar_revision,
    listar_reportes,
    listar_mensajes_admin,
    normalizar_paginacion,
)

__all__ = [
    "existe_reporte",
    "guardar_revision",
    "listar_reportes",
    "listar_mensajes_admin",
    "normalizar_paginacion",
]
