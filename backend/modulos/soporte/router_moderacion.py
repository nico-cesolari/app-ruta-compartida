# Archivo: backend/modulos/soporte/router_moderacion.py
"""Fachada compatible de rutas de moderación de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.moderacion")
sys.modules[__name__] = _implementacion
