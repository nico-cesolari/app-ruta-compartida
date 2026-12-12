# Archivo: backend/modulos/identidad/router_oauth.py
"""Fachada temporal de compatibilidad: fachada de compatibilidad para OAuth."""

import sys
from modulos.identidad.rutas import oauth as _implementacion

# Conserva el objeto módulo para imports y monkeypatches históricos.
sys.modules[__name__] = _implementacion
