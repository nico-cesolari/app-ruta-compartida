# Archivo: backend/modulos/identidad/router_autenticacion.py
"""Fachada temporal de compatibilidad: fachada de compatibilidad para autenticación."""

import sys
from modulos.identidad.rutas import autenticacion as _implementacion

# Conserva el objeto módulo para imports y monkeypatches históricos.
sys.modules[__name__] = _implementacion
