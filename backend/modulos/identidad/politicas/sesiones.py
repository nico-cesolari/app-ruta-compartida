# Archivo: backend/modulos/identidad/politicas/sesiones.py
"""Reglas puras para validar y presentar datos de sesión."""
from __future__ import annotations


def token_version_vigente(version_token: object, version_actual: object) -> bool:
    """Compara las versiones de sesión y rechaza tokens anteriores a una revocación."""
    try:
        return int(version_token) == int(version_actual)
    except (TypeError, ValueError):
        return False


def usuario_sin_datos_internos(usuario: dict) -> dict:
    """Crea una copia pública del usuario sin contadores internos de seguridad."""
    return {
        campo: valor
        for campo, valor in usuario.items()
        if campo != "token_version"
    }
