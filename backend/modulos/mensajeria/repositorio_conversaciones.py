# Archivo: backend/modulos/mensajeria/repositorio_conversaciones.py
"""Fachada de compatibilidad para la persistencia de conversaciones."""

from modulos.mensajeria.persistencia.conversaciones import (
    TABLAS_CHAT,
    buscar_participantes,
    listar_conversaciones,
    listar_no_leidos,
    listar_pagina_mensajes,
    marcar_mensajes_leidos,
    marcar_notificaciones_leidas,
    obtener_conversacion,
)

__all__ = [
    "TABLAS_CHAT",
    "buscar_participantes",
    "listar_conversaciones",
    "listar_no_leidos",
    "listar_pagina_mensajes",
    "marcar_mensajes_leidos",
    "marcar_notificaciones_leidas",
    "obtener_conversacion",
]
