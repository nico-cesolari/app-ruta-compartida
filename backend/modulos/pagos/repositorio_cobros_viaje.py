# Archivo: backend/modulos/pagos/repositorio_cobros_viaje.py
"""Fachada de compatibilidad para cobros manuales de viaje."""

from modulos.pagos.persistencia.cobros_viaje import (
    insertar_confirmacion,
    listar_confirmaciones_viaje,
    listar_detalles_confirmaciones_viaje,
    obtener_confirmacion_asiento,
    obtener_metodo_cobro,
)

__all__ = [
    "insertar_confirmacion",
    "listar_confirmaciones_viaje",
    "listar_detalles_confirmaciones_viaje",
    "obtener_confirmacion_asiento",
    "obtener_metodo_cobro",
]
