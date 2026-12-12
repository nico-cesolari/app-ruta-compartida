# Archivo: backend/modulos/pagos/servicio_paquetes.py
"""Fachada compatible del caso de uso de paquetes."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.pagos.casos_uso.paquetes")
sys.modules[__name__] = _implementacion
