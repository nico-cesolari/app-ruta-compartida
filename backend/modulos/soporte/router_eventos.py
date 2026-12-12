# Archivo: backend/modulos/soporte/router_eventos.py
"""Fachada compatible de rutas de eventos de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.eventos")
sys.modules[__name__] = _implementacion
