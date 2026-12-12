# Archivo: backend/modulos/notificaciones/repositorio_outbox.py
"""Fachada de compatibilidad para la persistencia de la outbox."""

from modulos.notificaciones.persistencia.outbox import (
    MAX_INTENTOS,
    encolar,
    marcar_enviada,
    reclamar_siguiente,
    registrar_fallo,
)

__all__ = [
    "MAX_INTENTOS",
    "encolar",
    "marcar_enviada",
    "reclamar_siguiente",
    "registrar_fallo",
]
