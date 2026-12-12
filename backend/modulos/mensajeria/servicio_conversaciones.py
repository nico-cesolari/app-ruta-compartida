# Archivo: backend/modulos/mensajeria/servicio_conversaciones.py
"""Alias de compatibilidad al caso de uso de conversaciones canónico."""
from importlib import import_module
import sys

_implementacion = import_module("modulos.mensajeria.casos_uso.conversaciones")
sys.modules[__name__] = _implementacion
