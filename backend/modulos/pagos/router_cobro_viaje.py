# Archivo: backend/modulos/pagos/router_cobro_viaje.py
"""Fachada compatible de rutas de cobro de viajes."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.rutas.cobro_viaje")
sys.modules[__name__] = _implementacion
