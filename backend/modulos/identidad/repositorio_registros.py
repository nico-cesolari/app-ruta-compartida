# Archivo: backend/modulos/identidad/repositorio_registros.py
"""Fachada temporal de compatibilidad para la persistencia de registros."""
from modulos.identidad.persistencia.registros import (
    actualizar_codigo_registro,
    crear_cuenta_local,
    crear_registro_pendiente,
    eliminar_registro_pendiente,
    finalizar_registro_pendiente,
    obtener_registro_pendiente,
    sumar_intento_registro,
)

__all__ = [
    "actualizar_codigo_registro",
    "crear_cuenta_local",
    "crear_registro_pendiente",
    "eliminar_registro_pendiente",
    "finalizar_registro_pendiente",
    "obtener_registro_pendiente",
    "sumar_intento_registro",
]
