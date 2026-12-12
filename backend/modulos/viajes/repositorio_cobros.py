# Archivo: backend/modulos/viajes/repositorio_cobros.py
"""Fachada de compatibilidad para consultas de cobros sobre Viajes."""

from modulos.viajes.persistencia.cobros import (
    obtener_solicitud_aceptada_para_cobro,
    obtener_viaje_para_cobro,
)

__all__ = ["obtener_solicitud_aceptada_para_cobro", "obtener_viaje_para_cobro"]
