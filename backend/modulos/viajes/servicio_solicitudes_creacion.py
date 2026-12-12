# Archivo: backend/modulos/viajes/servicio_solicitudes_creacion.py
"""Fachada de compatibilidad para el caso de uso canónico de Viajes."""

import sys as _sys
from importlib import import_module as _import_module

_implementacion = _import_module("modulos.viajes.casos_uso.solicitudes_creacion")
_sys.modules[__name__] = _implementacion
