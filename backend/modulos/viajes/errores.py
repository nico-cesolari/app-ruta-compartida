# Archivo: backend/modulos/viajes/errores.py
"""Errores de reglas del dominio Viajes, independientes del transporte HTTP."""


class ErrorReglaViaje(Exception):
    """Representa una regla de Viajes que impide completar una operación."""

    def __init__(self, codigo: str, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje
