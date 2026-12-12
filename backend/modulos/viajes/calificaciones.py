# Archivo: backend/modulos/viajes/calificaciones.py
"""Fachada compatible para las consultas de calificaciones."""
from __future__ import annotations

from modulos.viajes.persistencia.calificaciones import calificaciones_pendientes

__all__ = ["calificaciones_pendientes"]
