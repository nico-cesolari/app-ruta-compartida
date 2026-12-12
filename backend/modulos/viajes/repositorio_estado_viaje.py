# Archivo: backend/modulos/viajes/repositorio_estado_viaje.py
"""Fachada temporal de compatibilidad para el estado persistido de viajes."""

from modulos.viajes.persistencia.estado_viaje import (
    actualizar_estado,
    cancelar_paquetes_pendientes,
    cancelar_reservas_activas,
    cerrar_seguimiento_activo,
    finalizar_seguimiento,
    listar_paquetes_pendientes,
    listar_pasajeros_aceptados,
    listar_reservas_activas,
    obtener_viaje_propio,
)

__all__ = [
    "actualizar_estado",
    "cancelar_paquetes_pendientes",
    "cancelar_reservas_activas",
    "cerrar_seguimiento_activo",
    "finalizar_seguimiento",
    "listar_paquetes_pendientes",
    "listar_pasajeros_aceptados",
    "listar_reservas_activas",
    "obtener_viaje_propio",
]
