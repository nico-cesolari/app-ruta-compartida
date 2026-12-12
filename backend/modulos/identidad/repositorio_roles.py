# Archivo: backend/modulos/identidad/repositorio_roles.py
"""Fachada temporal de compatibilidad para la persistencia de roles."""
from modulos.identidad.persistencia.roles import (
    asegurar_pasajero,
    listar_roles,
    quitar_conductor,
    reemplazar_roles,
    revocar_conductores_sin_licencia,
)

__all__ = [
    "asegurar_pasajero",
    "listar_roles",
    "quitar_conductor",
    "reemplazar_roles",
    "revocar_conductores_sin_licencia",
]
