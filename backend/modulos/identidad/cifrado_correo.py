# Archivo: backend/modulos/identidad/cifrado_correo.py
"""Alias histórico del cifrado privado común de correos.

El algoritmo se comparte entre Identidad y Notificaciones para evitar una
dependencia de un dominio sobre la infraestructura privada de otro.
"""
import sys as _sys
from importlib import import_module as _import_module

_implementacion = _import_module("compartido.cifrado_correo")
_sys.modules[__name__] = _implementacion
