# Archivo: backend/modulos/soporte/servicio_resumen.py
"""Fachada compatible del caso de uso de resumen de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.resumen")
sys.modules[__name__] = _implementacion
