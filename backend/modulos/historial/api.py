# Archivo: backend/modulos/historial/api.py
"""Contrato público de limpieza del historial personal."""

from modulos.historial.casos_uso.limpiar import limpiar_historial

__all__ = ["limpiar_historial"]
