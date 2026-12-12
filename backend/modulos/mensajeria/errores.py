# Archivo: backend/modulos/mensajeria/errores.py
"""Errores de aplicación compartidos por los casos de uso de Mensajería."""


class ErrorMensaje(Exception):
    """Error de validación o acceso a una conversación o mensaje."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje
