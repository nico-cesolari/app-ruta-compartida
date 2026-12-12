# Archivo: backend/modulos/soporte/router_consultas.py
"""Fachada compatible de rutas de consultas de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.consultas")
sys.modules[__name__] = _implementacion
