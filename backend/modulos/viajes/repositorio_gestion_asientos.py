# Archivo: backend/modulos/viajes/repositorio_gestion_asientos.py
"""Fachada de compatibilidad para la gestión persistida de asientos."""

from modulos.viajes.persistencia.gestion_asientos import (
    guardar_estado_asientos,
    obtener_viaje_para_gestion,
)

__all__ = ["guardar_estado_asientos", "obtener_viaje_para_gestion"]
