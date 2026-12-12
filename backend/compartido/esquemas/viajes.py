# Archivo: backend/compartido/esquemas/viajes.py
"""Fachada temporal; la definición pertenece a Viajes."""
from modulos.viajes.persistencia.esquema import crear_tablas_viajes, crear_tablas_calificaciones

__all__ = ["crear_tablas_viajes", "crear_tablas_calificaciones"]
