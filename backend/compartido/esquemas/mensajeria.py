# Archivo: backend/compartido/esquemas/mensajeria.py
"""Fachada histórica del esquema de Mensajería.

Las tablas pertenecen al módulo Mensajería; esta ubicación se conserva para
consumidores y migraciones que todavía importan las constantes antiguas.
"""
from modulos.mensajeria.persistencia.esquema import (
    SQL_CREAR_INDICE_UBICACION_CHAT,
    SQL_CREAR_MENSAJES_UBICACION_CHAT,
    SQL_CREAR_SESIONES_UBICACION_CHAT,
    crear_tablas_mensajeria,
)

__all__ = [
    "SQL_CREAR_INDICE_UBICACION_CHAT",
    "SQL_CREAR_MENSAJES_UBICACION_CHAT",
    "SQL_CREAR_SESIONES_UBICACION_CHAT",
    "crear_tablas_mensajeria",
]
