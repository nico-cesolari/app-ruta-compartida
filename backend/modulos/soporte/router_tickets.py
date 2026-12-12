# Archivo: backend/modulos/soporte/router_tickets.py
"""Fachada compatible de rutas de tickets de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.tickets")
sys.modules[__name__] = _implementacion
