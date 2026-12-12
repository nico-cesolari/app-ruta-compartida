# Archivo: backend/modulos/pagos/repositorio_metodos_pago.py
"""Fachada de compatibilidad para métodos de pago."""

from compartido.persistencia import conexion
from modulos.pagos.persistencia.metodos_pago import (
    agregar_metodo_pago,
    eliminar_metodo_pago,
    listar_metodos_pago,
    marcar_metodo_principal,
)

__all__ = [
    "conexion",
    "agregar_metodo_pago",
    "eliminar_metodo_pago",
    "listar_metodos_pago",
    "marcar_metodo_principal",
]
