# Archivo: backend/modulos/soporte/router_paquetes.py
"""Fachada compatible de rutas de paquetes de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.paquetes")
sys.modules[__name__] = _implementacion
