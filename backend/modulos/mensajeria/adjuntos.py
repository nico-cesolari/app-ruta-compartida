# Archivo: backend/modulos/mensajeria/adjuntos.py
"""Alias de compatibilidad al caso de uso de adjuntos canónico."""
from importlib import import_module
import sys

_implementacion = import_module("modulos.mensajeria.casos_uso.adjuntos")
sys.modules[__name__] = _implementacion
