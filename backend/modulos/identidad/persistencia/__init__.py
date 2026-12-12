# Archivo: backend/modulos/identidad/persistencia/__init__.py
"""Acceso a datos del dominio Identidad.

Cada archivo concentra las operaciones de persistencia de un agregado.
La coordinación de casos de uso y las reglas del dominio viven en otras capas.
"""

__all__ = (
    "cuentas",
    "credenciales",
    "licencias",
    "perfiles",
    "registros",
    "roles",
    "sesiones",
)
