# Archivo: backend/compartido/esquemas/notificaciones.py
"""Fachada temporal; la definición pertenece a Notificaciones."""
from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones, crear_tablas_push

__all__ = ["crear_tablas_notificaciones", "crear_tablas_push"]
