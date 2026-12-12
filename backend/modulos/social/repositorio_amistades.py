# Archivo: backend/modulos/social/repositorio_amistades.py
"""Fachada de compatibilidad para amistades, invitaciones y chats."""

from modulos.social.persistencia.amistades import (
    SQL_AMIGOS,
    SQL_SOLICITUDES,
    aceptar_invitacion,
    aceptar_solicitud,
    eliminar_solicitud,
    insertar_conversacion_amigos,
    insertar_invitacion,
    listar_amigos,
    listar_solicitudes,
    obtener_conversacion_amigos,
    obtener_invitacion,
    obtener_solicitud_pendiente,
    rechazar_invitacion,
    son_amigos,
)

__all__ = [
    "SQL_AMIGOS",
    "SQL_SOLICITUDES",
    "aceptar_invitacion",
    "aceptar_solicitud",
    "eliminar_solicitud",
    "insertar_conversacion_amigos",
    "insertar_invitacion",
    "listar_amigos",
    "listar_solicitudes",
    "obtener_conversacion_amigos",
    "obtener_invitacion",
    "obtener_solicitud_pendiente",
    "rechazar_invitacion",
    "son_amigos",
]
