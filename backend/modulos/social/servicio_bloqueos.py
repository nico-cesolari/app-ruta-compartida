# Archivo: backend/modulos/social/servicio_bloqueos.py
"""Fachada de compatibilidad para casos de uso de bloqueos."""

from modulos.social.casos_uso.bloqueos import (
    ErrorBloqueo,
    bloqueo_activo,
    bloquear_usuario,
    desbloquear_usuario,
    estado_bloqueo,
)

__all__ = [
    "ErrorBloqueo",
    "bloqueo_activo",
    "bloquear_usuario",
    "desbloquear_usuario",
    "estado_bloqueo",
]
