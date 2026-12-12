# Archivo: backend/modulos/identidad/servicio_oauth.py
"""Fachada compatible del caso de uso OAuth."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.identidad.casos_uso.oauth")
sys.modules[__name__] = _implementacion
