# Archivo: backend/modulos/pagos/servicio_metodos_pago.py
"""Fachada compatible del caso de uso de métodos de pago."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.casos_uso.metodos_pago")
sys.modules[__name__] = _implementacion
