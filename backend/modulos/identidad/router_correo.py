# Archivo: backend/modulos/identidad/router_correo.py
"""Fachada temporal de compatibilidad: fachada de compatibilidad para autenticación por correo."""

import sys
from modulos.identidad.rutas import correo as _implementacion

# Conserva el objeto módulo para imports y monkeypatches históricos.
sys.modules[__name__] = _implementacion
