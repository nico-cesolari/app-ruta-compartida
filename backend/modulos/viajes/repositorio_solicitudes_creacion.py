# Archivo: backend/modulos/viajes/repositorio_solicitudes_creacion.py
"""Fachada histórica de Viajes para solicitudes y chats de reserva.

Las consultas de solicitudes pertenecen a Viajes. La creación y recuperación
material de conversaciones se delega al repositorio propietario de Mensajería.
"""
from modulos.mensajeria.persistencia.conversaciones import (
    insertar_conversacion_viaje as insertar_conversacion,
    obtener_conversacion_viaje as obtener_conversacion,
)
from modulos.viajes.persistencia.solicitudes_creacion import (
    insertar_solicitud,
    listar_reservas_activas_para_solapamiento,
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
