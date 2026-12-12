# Archivo: backend/modulos/mensajeria/servicio_ubicaciones.py
"""Fachada temporal de compatibilidad para el caso de uso ubicaciones."""

import sys
from modulos.mensajeria.casos_uso import ubicaciones as _implementacion

# Comparte el objeto de módulo real para conservar imports y monkeypatches.
sys.modules[__name__] = _implementacion
