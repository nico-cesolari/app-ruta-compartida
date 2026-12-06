"""Fachada compatible de rutas de checkout de paquetes."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.rutas.checkout_paquetes")
sys.modules[__name__] = _implementacion
