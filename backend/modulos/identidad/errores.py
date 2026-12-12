# Archivo: backend/modulos/identidad/errores.py
"""Errores propios del dominio Identidad."""


class ErrorAccesoIdentidad(Exception):
    """Indica que una cuenta no cumple los requisitos de acceso a una capacidad."""

    def __init__(self, mensaje: str) -> None:
        super().__init__(mensaje)
        self.mensaje = mensaje


class ErrorIdentidad(Exception):
    """Error de aplicación de Identidad con estado traducible por el adaptador HTTP."""

    def __init__(self, codigo_http: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo_http = codigo_http
        self.mensaje = mensaje
