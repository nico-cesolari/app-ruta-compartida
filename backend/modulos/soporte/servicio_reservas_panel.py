# Archivo: backend/modulos/soporte/servicio_reservas_panel.py
"""Fachada compatible del caso de uso de reservas de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.reservas_panel")
sys.modules[__name__] = _implementacion
