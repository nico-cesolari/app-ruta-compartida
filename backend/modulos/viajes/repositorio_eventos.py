# Archivo: backend/modulos/viajes/repositorio_eventos.py
"""Fachada de compatibilidad para la persistencia del catálogo de eventos."""

from modulos.viajes.persistencia.eventos import (
    insertar_evento,
    listar_eventos,
    listar_viajes_de_evento,
    obtener_evento,
)

__all__ = [
    "insertar_evento",
    "listar_eventos",
    "listar_viajes_de_evento",
    "obtener_evento",
]
