# Archivo: backend/modulos/soporte/servicio_catalogos_panel.py
"""Fachada compatible del caso de uso de catálogos de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.catalogos_panel")
sys.modules[__name__] = _implementacion
