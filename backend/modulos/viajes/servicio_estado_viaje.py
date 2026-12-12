# Archivo: backend/modulos/viajes/servicio_estado_viaje.py
"""Fachada de compatibilidad para el caso de uso canónico de Viajes."""

import sys as _sys
from importlib import import_module as _import_module

_implementacion = _import_module("modulos.viajes.casos_uso.estado_viaje")
_sys.modules[__name__] = _implementacion
