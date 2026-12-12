# Archivo: backend/modulos/pagos/servicio_checkout_paquetes.py
"""Fachada compatible del caso de uso de checkout de paquetes."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.casos_uso.checkout_paquetes")
sys.modules[__name__] = _implementacion
