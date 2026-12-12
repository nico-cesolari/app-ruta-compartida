# Archivo: backend/modulos/social/servicio_amistades.py
"""Fachada de compatibilidad para casos de uso de amistades."""

from modulos.social.casos_uso.amistades import (
    ErrorSocial,
    aceptar_invitacion,
    aceptar_solicitud,
    crear_invitacion,
    listar_amigos,
    listar_solicitudes,
    rechazar_invitacion,
    rechazar_solicitud,
    ver_invitacion,
)

__all__ = [
    "ErrorSocial",
    "aceptar_invitacion",
    "aceptar_solicitud",
    "crear_invitacion",
    "listar_amigos",
    "listar_solicitudes",
    "rechazar_invitacion",
    "rechazar_solicitud",
    "ver_invitacion",
]
