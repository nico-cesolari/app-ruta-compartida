# Archivo: backend/modulos/soporte/repositorio_usuarios_panel.py
"""Fachada de compatibilidad para consultas de usuarios del panel."""

from modulos.soporte.persistencia.usuarios_panel import (
    listar_roles,
    listar_usuarios,
)

__all__ = ["listar_roles", "listar_usuarios"]
