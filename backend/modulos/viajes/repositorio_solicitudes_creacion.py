# Archivo: backend/modulos/viajes/repositorio_solicitudes_creacion.py
"""Fachada temporal para conservar los imports históricos de Viajes."""

from modulos.viajes.persistencia.solicitudes_creacion import (
    insertar_conversacion,
    insertar_solicitud,
    listar_reservas_activas_para_solapamiento,
    obtener_conversacion,
    obtener_nombre_pasajero,
    obtener_solicitud,
    obtener_viaje,
    tiene_solicitud_activa,
)

__all__ = [
    "insertar_conversacion",
    "insertar_solicitud",
    "listar_reservas_activas_para_solapamiento",
    "obtener_conversacion",
    "obtener_nombre_pasajero",
    "obtener_solicitud",
    "obtener_viaje",
    "tiene_solicitud_activa",
]
