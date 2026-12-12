# Archivo: backend/modulos/viajes/router_seguimiento_websocket.py
"""Fachada de compatibilidad para la ruta canónica de Viajes."""

import sys as _sys
from importlib import import_module as _import_module

_implementacion = _import_module("modulos.viajes.rutas.seguimiento_websocket")
_sys.modules[__name__] = _implementacion
