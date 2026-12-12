# Archivo: backend/modulos/social/rutas/__init__.py
"""Adaptadores HTTP del dominio Social.

Estos routers traducen solicitudes HTTP a casos de uso; no contienen consultas
SQL ni reglas de negocio.
"""
__all__ = [
    "amistades",
    "bloqueos",
    "invitaciones",
    "perfiles_publicos",
    "router",
]
