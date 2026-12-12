# Archivo: backend/modulos/pagos/errores.py
"""Errores propios de la integración de Pagos con proveedores externos."""


class ErrorServicioPago(Exception):
    """Fallo controlado de configuración, autorización o comunicación de pagos."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje
