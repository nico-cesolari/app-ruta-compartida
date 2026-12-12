# Archivo: backend/modulos/identidad/router_perfil.py
"""Fachada temporal de compatibilidad: fachada de compatibilidad para perfil."""

import sys
from modulos.identidad.rutas import perfil as _implementacion

# Conserva el objeto módulo para imports y monkeypatches históricos.
sys.modules[__name__] = _implementacion
