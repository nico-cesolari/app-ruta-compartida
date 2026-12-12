# Archivo: backend/modulos/viajes/router_gestion_asientos.py
"""Fachada de compatibilidad para la ruta canónica de Viajes."""

import sys as _sys
from importlib import import_module as _import_module

_implementacion = _import_module("modulos.viajes.rutas.gestion_asientos")
_sys.modules[__name__] = _implementacion
