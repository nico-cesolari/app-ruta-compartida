# Archivo: backend/modulos/identidad/servicio_licencias.py
"""Fachada compatible de políticas de licencias."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.identidad.politicas.licencias")
sys.modules[__name__] = _implementacion
