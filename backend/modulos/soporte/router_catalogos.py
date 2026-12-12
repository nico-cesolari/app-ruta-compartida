# Archivo: backend/modulos/soporte/router_catalogos.py
"""Fachada compatible de rutas de catálogos de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.catalogos")
sys.modules[__name__] = _implementacion
