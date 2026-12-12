# Archivo: backend/modulos/soporte/router_acceso.py
"""Fachada compatible de rutas de acceso de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.acceso")
sys.modules[__name__] = _implementacion
