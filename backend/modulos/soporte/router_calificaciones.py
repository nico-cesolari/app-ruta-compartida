# Archivo: backend/modulos/soporte/router_calificaciones.py
"""Fachada compatible de rutas de calificaciones de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.calificaciones")
sys.modules[__name__] = _implementacion
