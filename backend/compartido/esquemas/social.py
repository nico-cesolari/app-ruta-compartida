# Archivo: backend/compartido/esquemas/social.py
"""Fachada temporal; las definiciones pertenecen a Viajes y Social."""
from modulos.viajes.persistencia.esquema import crear_tablas_pasajeros_guardados
from modulos.social.persistencia.esquema import crear_tablas_social

__all__ = ["crear_tablas_pasajeros_guardados", "crear_tablas_social"]
