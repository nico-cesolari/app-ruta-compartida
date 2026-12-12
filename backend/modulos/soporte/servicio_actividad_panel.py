# Archivo: backend/modulos/soporte/servicio_actividad_panel.py
"""Fachada compatible del caso de uso de actividad de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.actividad_panel")
sys.modules[__name__] = _implementacion
