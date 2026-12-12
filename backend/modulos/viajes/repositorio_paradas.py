# Archivo: backend/modulos/viajes/repositorio_paradas.py
"""Fachada temporal de compatibilidad para la persistencia de paradas."""

from modulos.viajes.persistencia.paradas import (
    actualizar_estado,
    eliminar_parada,
    insertar_parada,
    listar_paradas,
    listar_pasajeros_aceptados,
    obtener_parada,
    obtener_seguimiento,
    obtener_ultima_orden,
    obtener_viaje,
    obtener_viaje_gestion,
    reordenar_paradas,
    tiene_reserva_aceptada,
)

__all__ = [
    "actualizar_estado",
    "eliminar_parada",
    "insertar_parada",
    "listar_paradas",
    "listar_pasajeros_aceptados",
    "obtener_parada",
    "obtener_seguimiento",
    "obtener_ultima_orden",
    "obtener_viaje",
    "obtener_viaje_gestion",
    "reordenar_paradas",
    "tiene_reserva_aceptada",
]
