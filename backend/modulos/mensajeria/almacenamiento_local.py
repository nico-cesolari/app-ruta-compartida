# Archivo: backend/modulos/mensajeria/almacenamiento_local.py
"""Fachada de compatibilidad al adaptador local compartido de Storage."""

from importlib import import_module as _import_module
import sys as _sys

_implementacion = _import_module("compartido.almacenamiento_local")
_sys.modules[__name__] = _implementacion
