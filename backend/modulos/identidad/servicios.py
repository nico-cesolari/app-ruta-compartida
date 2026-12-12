# Archivo: backend/modulos/identidad/servicios.py
"""Fachada temporal de compatibilidad para casos de uso de sesiones y credenciales."""

import sys
from modulos.identidad.casos_uso import sesiones as _implementacion

# Comparte el mismo objeto de módulo para conservar imports y monkeypatches.
sys.modules[__name__] = _implementacion
