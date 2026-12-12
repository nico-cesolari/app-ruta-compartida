# Archivo: backend/modulos/identidad/servicio_analisis_licencia.py
"""Fachada compatible de la integración de análisis de licencias."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.identidad.integraciones.analisis_licencia")
sys.modules[__name__] = _implementacion
