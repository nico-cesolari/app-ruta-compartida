# Archivo: backend/modulos/pagos/router_paquetes_operaciones.py
"""Fachada compatible de rutas de operaciones de paquetes."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.rutas.paquetes_operaciones")
sys.modules[__name__] = _implementacion
