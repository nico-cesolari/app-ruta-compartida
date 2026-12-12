# Archivo: backend/modulos/soporte/servicio_calificaciones_panel.py
"""Fachada compatible del caso de uso de calificaciones de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.calificaciones_panel")
sys.modules[__name__] = _implementacion
