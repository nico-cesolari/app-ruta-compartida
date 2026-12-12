# Archivo: backend/modulos/social/servicio_perfiles_publicos.py
"""Fachada de compatibilidad para casos de uso de perfiles públicos."""

from modulos.social.casos_uso.perfiles_publicos import (
    ErrorPerfilPublico,
    obtener_perfil_publico,
)

__all__ = ["ErrorPerfilPublico", "obtener_perfil_publico"]
