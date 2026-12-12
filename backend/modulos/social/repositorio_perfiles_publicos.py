# Archivo: backend/modulos/social/repositorio_perfiles_publicos.py
"""Fachada de compatibilidad para perfiles públicos del dominio Social."""

from modulos.social.persistencia.perfiles_publicos import (
    comparte_actividad,
    conductor_verificado,
    contar_viajes_finalizados,
    listar_resenas,
    obtener_persona,
    obtener_roles,
    obtener_valoracion,
    obtener_vehiculo,
    tiene_bloqueo,
    tiene_viajes_publicados,
)

__all__ = [
    "comparte_actividad",
    "conductor_verificado",
    "contar_viajes_finalizados",
    "listar_resenas",
    "obtener_persona",
    "obtener_roles",
    "obtener_valoracion",
    "obtener_vehiculo",
    "tiene_bloqueo",
    "tiene_viajes_publicados",
]
