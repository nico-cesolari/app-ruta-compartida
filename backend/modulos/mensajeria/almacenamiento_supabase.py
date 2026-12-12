# Archivo: backend/modulos/mensajeria/almacenamiento_supabase.py
"""Fachada de compatibilidad al adaptador Supabase compartido."""

from importlib import import_module as _import_module
import sys as _sys

_implementacion = _import_module("compartido.almacenamiento_supabase")
_sys.modules[__name__] = _implementacion
