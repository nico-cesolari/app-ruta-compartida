# Archivo: backend/modulos/viajes/repositorio_pasajeros_guardados.py
"""Fachada de compatibilidad para la persistencia de pasajeros guardados."""

from modulos.viajes.persistencia.pasajeros_guardados import (
    actualizar_invitado,
    actualizar_registrado,
    buscar_invitado,
    buscar_por_usuario,
    eliminar_pasajero,
    insertar_pasajero,
    listar_pasajeros,
    obtener_pasajero,
)

__all__ = [
    "actualizar_invitado",
    "actualizar_registrado",
    "buscar_invitado",
    "buscar_por_usuario",
    "eliminar_pasajero",
    "insertar_pasajero",
    "listar_pasajeros",
    "obtener_pasajero",
]
