# Archivo: backend/modulos/viajes/repositorio_asientos.py
"""Fachada temporal para consultas y escrituras de asientos."""

from modulos.viajes.persistencia.asientos import (
    SQL_METADATOS_VIAJE,
    SQL_RESERVAS_ACTIVAS,
    guardar_asientos_reserva,
    guardar_layout,
    obtener_metadatos,
    obtener_reservas_activas,
)

__all__ = [
    "SQL_METADATOS_VIAJE",
    "SQL_RESERVAS_ACTIVAS",
    "guardar_asientos_reserva",
    "guardar_layout",
    "obtener_metadatos",
    "obtener_reservas_activas",
]
