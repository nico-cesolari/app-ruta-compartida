# Archivo: backend/modulos/viajes/servicio_busqueda_viajes.py
"""Fachada de compatibilidad para el caso de uso canónico de Viajes."""

import sys as _sys
from importlib import import_module as _import_module

_implementacion = _import_module("modulos.viajes.casos_uso.busqueda_viajes")
_sys.modules[__name__] = _implementacion
