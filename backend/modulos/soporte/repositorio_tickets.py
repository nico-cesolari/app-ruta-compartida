# Archivo: backend/modulos/soporte/repositorio_tickets.py
"""Fachada de compatibilidad para tickets e historial de Soporte."""

from modulos.soporte.persistencia.tickets import (
    actualizar_ticket,
    insertar_historial_ticket,
    insertar_ticket,
    listar_historial_ticket,
    listar_tickets,
    listar_tickets_usuario,
    normalizar_paginacion,
    obtener_estado_ticket,
    obtener_ticket,
    obtener_usuario,
)
from modulos.soporte.persistencia.actividad import insertar_actividad

__all__ = [
    "actualizar_ticket",
    "insertar_actividad",
    "insertar_historial_ticket",
    "insertar_ticket",
    "listar_historial_ticket",
    "listar_tickets",
    "listar_tickets_usuario",
    "normalizar_paginacion",
    "obtener_estado_ticket",
    "obtener_ticket",
    "obtener_usuario",
]
