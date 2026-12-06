"""Fachada compatible de rutas de paquetes."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.rutas.paquetes")
sys.modules[__name__] = _implementacion
