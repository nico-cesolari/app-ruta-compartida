"""Fachada de compatibilidad para las dependencias de roles en Viajes."""

from modulos.viajes.persistencia.roles_viaje import (
    tiene_reservas_activas,
    tiene_viajes_registrados,
)

__all__ = ["tiene_reservas_activas", "tiene_viajes_registrados"]
