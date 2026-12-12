# Archivo: backend/compartido/esquemas/identidad.py
"""Fachada temporal; la definición pertenece a Identidad."""
from modulos.identidad.persistencia.esquema import crear_tablas_base, crear_tablas_conductor

__all__ = ["crear_tablas_base", "crear_tablas_conductor"]
