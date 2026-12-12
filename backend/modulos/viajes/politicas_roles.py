# Archivo: backend/modulos/viajes/politicas_roles.py
"""Fachada histórica de autorización; Identidad es dueña de los roles de cuenta."""
from modulos.identidad.api import exigir_rol

__all__ = ["exigir_rol"]
