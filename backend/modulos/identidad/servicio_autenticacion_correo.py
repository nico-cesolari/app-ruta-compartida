# Archivo: backend/modulos/identidad/servicio_autenticacion_correo.py
"""Fachada compatible del caso de uso de autenticación por correo."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.identidad.casos_uso.autenticacion_correo")
sys.modules[__name__] = _implementacion
