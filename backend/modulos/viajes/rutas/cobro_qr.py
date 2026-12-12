# Archivo: backend/modulos/viajes/rutas/cobro_qr.py
"""Fachada de compatibilidad para el router de cobros de Pagos."""

from modulos.pagos.api import crear_router_cobro_viaje as crear_router

__all__ = ["crear_router"]
