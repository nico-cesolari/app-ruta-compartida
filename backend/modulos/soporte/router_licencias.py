"""Fachada compatible de rutas de licencias de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.licencias")
sys.modules[__name__] = _implementacion
