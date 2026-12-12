# Archivo: backend/modulos/pagos/router_metodos.py
"""Fachada compatible de rutas de métodos de pago."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.rutas.metodos")
sys.modules[__name__] = _implementacion
