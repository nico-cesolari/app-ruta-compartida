# Archivo: backend/modulos/viajes/repositorio_viajes.py
"""Fachada temporal para consultas del agregado Viaje."""

from modulos.viajes.persistencia.viajes import (
    SQL_DETALLE_VIAJE,
    obtener_datos_para_envio,
    obtener_detalle_viaje,
)

__all__ = ["SQL_DETALLE_VIAJE", "obtener_datos_para_envio", "obtener_detalle_viaje"]
