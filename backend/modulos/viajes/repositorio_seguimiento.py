# Archivo: backend/modulos/viajes/repositorio_seguimiento.py
"""Fachada de compatibilidad para la persistencia del seguimiento GPS."""

from modulos.viajes.persistencia.seguimiento import (
    guardar_posicion,
    iniciar_seguimiento,
    listar_pasajeros_aceptados,
    obtener_estado,
    obtener_viaje,
    obtener_viaje_propio,
    tiene_reserva_aceptada,
)

__all__ = [
    "guardar_posicion",
    "iniciar_seguimiento",
    "listar_pasajeros_aceptados",
    "obtener_estado",
    "obtener_viaje",
    "obtener_viaje_propio",
    "tiene_reserva_aceptada",
]
