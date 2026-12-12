# Archivo: backend/modulos/social/repositorio_bloqueos.py
"""Fachada de compatibilidad para la persistencia de bloqueos."""

from modulos.social.persistencia.bloqueos import (
    bloqueo_mutuo,
    eliminar_bloqueo,
    existe_bloqueo,
    insertar_bloqueo,
    obtener_usuario,
)

__all__ = [
    "bloqueo_mutuo",
    "eliminar_bloqueo",
    "existe_bloqueo",
    "insertar_bloqueo",
    "obtener_usuario",
]
