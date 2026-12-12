# Archivo: backend/modulos/soporte/servicio_tickets.py
"""Fachada compatible del caso de uso de tickets de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.tickets")
sys.modules[__name__] = _implementacion
