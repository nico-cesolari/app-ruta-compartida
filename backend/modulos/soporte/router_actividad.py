# Archivo: backend/modulos/soporte/router_actividad.py
"""Fachada compatible de rutas de actividad de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.actividad")
sys.modules[__name__] = _implementacion
