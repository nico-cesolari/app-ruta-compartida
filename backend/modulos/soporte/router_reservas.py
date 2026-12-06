"""Fachada compatible de rutas de reservas de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.reservas")
sys.modules[__name__] = _implementacion
