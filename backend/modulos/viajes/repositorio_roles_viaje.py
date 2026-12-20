# Archivo: backend/modulos/viajes/repositorio_roles_viaje.py
"""Fachada de compatibilidad para las dependencias de roles en Viajes."""

from modulos.viajes.persistencia.roles_viaje import (
    contar_viajes_registrados,
    tiene_reservas_activas,
    tiene_viajes_registrados,
)

__all__ = [
    "contar_viajes_registrados",
    "tiene_reservas_activas",
    "tiene_viajes_registrados",
]