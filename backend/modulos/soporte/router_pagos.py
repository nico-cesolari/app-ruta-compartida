# Archivo: backend/modulos/soporte/router_pagos.py
"""Fachada compatible de rutas de pagos de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.rutas.pagos")
sys.modules[__name__] = _implementacion
