# Archivo: backend/modulos/social/persistencia/__init__.py
"""Capa de acceso a datos del dominio Social.

Agrupa las consultas y escrituras de amistades, bloqueos y perfiles públicos.
Las operaciones usan la conexión transaccional administrada por
compartido.persistencia.
"""
__all__ = ["amistades", "bloqueos", "perfiles_publicos"]
