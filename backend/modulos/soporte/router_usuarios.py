# Archivo: backend/modulos/soporte/router_usuarios.py
"""Fachada compatible de rutas de usuarios de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.usuarios")
sys.modules[__name__] = _implementacion
