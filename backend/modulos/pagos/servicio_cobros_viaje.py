# Archivo: backend/modulos/pagos/servicio_cobros_viaje.py
"""Fachada compatible del caso de uso de cobros de viajes."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.casos_uso.cobros_viaje")
sys.modules[__name__] = _implementacion
