# Archivo: backend/modulos/identidad/repositorio_licencias.py
"""Fachada temporal de compatibilidad para la persistencia de licencias."""
from modulos.identidad.persistencia.licencias import (
    conductor_habilitado,
    expirar_licencias_conducir,
    guardar_licencia_conducir,
    nombres_coinciden_con_licencia,
    obtener_imagen_licencia,
    obtener_licencia_conducir,
    obtener_roles,
)

__all__ = [
    "conductor_habilitado",
    "expirar_licencias_conducir",
    "guardar_licencia_conducir",
    "nombres_coinciden_con_licencia",
    "obtener_imagen_licencia",
    "obtener_licencia_conducir",
    "obtener_roles",
]
