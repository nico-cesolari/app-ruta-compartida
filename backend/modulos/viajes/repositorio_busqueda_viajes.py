# Archivo: backend/modulos/viajes/repositorio_busqueda_viajes.py
"""Fachada temporal para las consultas de búsqueda de Viajes."""

from modulos.viajes.persistencia.busqueda_viajes import (
    SQL_BUSQUEDA_VIAJES,
    buscar_viajes,
    obtener_ids_viajes_conductor,
)

__all__ = ["SQL_BUSQUEDA_VIAJES", "buscar_viajes", "obtener_ids_viajes_conductor"]
