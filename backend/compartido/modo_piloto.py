# Archivo: backend/compartido/modo_piloto.py
"""Configuración central del modo piloto y su política de persistencia."""
from __future__ import annotations

import os


_VALORES_ACTIVOS = {"1", "true", "yes", "on", "si", "sí"}
_VALORES_INACTIVOS = {"0", "false", "no", "off"}


def modo_piloto_activo() -> bool:
    """Activa el piloto por defecto fuera de desarrollo y tests.

    La salida a producción completa requiere desactivarlo explícitamente con
    RUTA_COMPARTIDA_MODO_PILOTO=false. Ante una configuración inválida se falla
    de forma segura: el piloto permanece activo.
    """
    configuracion = os.getenv("RUTA_COMPARTIDA_MODO_PILOTO")
    if configuracion is not None and configuracion.strip():
        valor = configuracion.strip().lower()
        if valor in _VALORES_ACTIVOS:
            return True
        if valor in _VALORES_INACTIVOS:
            return False
        return True

    entorno = os.getenv("APP_ENV", "production").strip().lower()
    return entorno not in {"development", "dev", "test", "testing"}
