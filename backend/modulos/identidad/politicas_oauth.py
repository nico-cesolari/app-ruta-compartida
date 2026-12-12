# Archivo: backend/modulos/identidad/politicas_oauth.py
"""Fachada de compatibilidad; las políticas viven en politicas.oauth."""
from modulos.identidad.politicas.oauth import (
    correo_apple_valido,
    usuario_apple,
    usuario_google,
)

__all__ = ["correo_apple_valido", "usuario_apple", "usuario_google"]
