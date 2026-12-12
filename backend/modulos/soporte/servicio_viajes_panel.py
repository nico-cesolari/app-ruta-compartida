# Archivo: backend/modulos/soporte/servicio_viajes_panel.py
"""Fachada compatible del caso de uso de viajes de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.viajes_panel")
sys.modules[__name__] = _implementacion
