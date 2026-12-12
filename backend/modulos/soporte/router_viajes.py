# Archivo: backend/modulos/soporte/router_viajes.py
"""Fachada compatible de rutas de viajes de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.viajes")
sys.modules[__name__] = _implementacion
