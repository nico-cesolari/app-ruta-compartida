# Archivo: backend/modulos/mensajeria/servicio_mensajes.py
"""Alias de compatibilidad al caso de uso de mensajes canónico."""
from importlib import import_module
import sys

_implementacion = import_module("modulos.mensajeria.casos_uso.mensajes")
sys.modules[__name__] = _implementacion
