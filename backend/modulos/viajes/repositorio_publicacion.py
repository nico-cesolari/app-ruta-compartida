# Archivo: backend/modulos/viajes/repositorio_publicacion.py
"""Fachada temporal de compatibilidad para la persistencia de publicación."""

from modulos.viajes.persistencia.publicacion import (
    guardar_asientos_iniciales,
    insertar_paradas,
    insertar_viaje,
    obtener_modelo_vehiculo,
)

__all__ = [
    "guardar_asientos_iniciales",
    "insertar_paradas",
    "insertar_viaje",
    "obtener_modelo_vehiculo",
]
