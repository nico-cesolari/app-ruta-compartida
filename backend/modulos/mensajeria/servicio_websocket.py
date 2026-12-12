# Archivo: backend/modulos/mensajeria/servicio_websocket.py
"""Alias de compatibilidad al caso de uso WebSocket canónico."""
from importlib import import_module
import sys

_implementacion = import_module("modulos.mensajeria.casos_uso.websocket")
sys.modules[__name__] = _implementacion
