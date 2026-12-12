# Archivo: backend/modulos/mensajeria/repositorio_mensajes.py
"""Fachada de compatibilidad para la persistencia de mensajes."""

from modulos.mensajeria.persistencia.mensajes import (
    TABLAS,
    buscar_reintento,
    insertar_mensaje,
    marcar_entregado,
    obtener_conversacion,
    obtener_conversacion_de_mensaje,
    obtener_mensaje,
)

__all__ = [
    "TABLAS",
    "buscar_reintento",
    "insertar_mensaje",
    "marcar_entregado",
    "obtener_conversacion",
    "obtener_conversacion_de_mensaje",
    "obtener_mensaje",
]
