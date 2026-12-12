# Archivo: backend/modulos/soporte/servicio_moderacion.py
"""Fachada compatible del caso de uso de moderación de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.moderacion")
sys.modules[__name__] = _implementacion
