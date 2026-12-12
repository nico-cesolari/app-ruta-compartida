# Archivo: backend/modulos/identidad/repositorio_credenciales.py
"""Fachada temporal de compatibilidad para la persistencia de credenciales."""
from modulos.identidad.persistencia.credenciales import (
    guardar_token_recuperacion,
    migrar_hash_credencial,
    obtener_credencial,
    restablecer_contrasena_con_token,
)

__all__ = [
    "guardar_token_recuperacion",
    "migrar_hash_credencial",
    "obtener_credencial",
    "restablecer_contrasena_con_token",
]
