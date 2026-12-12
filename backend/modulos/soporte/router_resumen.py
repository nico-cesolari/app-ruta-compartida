# Archivo: backend/modulos/soporte/router_resumen.py
"""Fachada compatible de rutas de resumen de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.resumen")
sys.modules[__name__] = _implementacion
