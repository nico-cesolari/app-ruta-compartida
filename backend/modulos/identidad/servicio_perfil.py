"""Fachada compatible de los casos de uso de perfil."""

from importlib import import_module
import sys

_implementacion = import_module("modulos.identidad.casos_uso.perfil")
sys.modules[__name__] = _implementacion
