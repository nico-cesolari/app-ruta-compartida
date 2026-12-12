# Archivo: backend/modulos/soporte/servicio_usuarios_panel.py
"""Fachada compatible del caso de uso de usuarios de Soporte."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.soporte.casos_uso.usuarios_panel")
sys.modules[__name__] = _implementacion
