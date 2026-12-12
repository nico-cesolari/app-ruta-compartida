# Archivo: backend/modulos/viajes/persistencia/actividades_usuario.py
"""Fachada compatible para registrar actividad, propiedad de Notificaciones."""
from __future__ import annotations


def insertar_actividad_usuario(con, actividad: dict) -> None:
    """Delega el comando en Notificaciones usando la conexión del caso de uso."""
    from modulos.notificaciones.api import registrar_actividad_usuario

    registrar_actividad_usuario(con, actividad)
