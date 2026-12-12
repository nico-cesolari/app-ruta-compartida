# Archivo: backend/modulos/identidad/servicio_eliminacion_cuenta.py
"""Fachada compatible del caso de uso de eliminación de cuenta."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.identidad.casos_uso.eliminacion_cuenta")
sys.modules[__name__] = _implementacion
