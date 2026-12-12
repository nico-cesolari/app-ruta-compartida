# Archivo: backend/modulos/viajes/repositorio_pasajeros.py
"""Fachada de compatibilidad para las consultas de identidad de pasajeros."""

from modulos.viajes.persistencia.pasajeros import (
    SQL_AMISTAD_ACEPTADA,
    SQL_USUARIO_PASAJERO,
    existe_amistad,
    obtener_usuario_pasajero,
)

__all__ = [
    "SQL_AMISTAD_ACEPTADA",
    "SQL_USUARIO_PASAJERO",
    "existe_amistad",
    "obtener_usuario_pasajero",
]
