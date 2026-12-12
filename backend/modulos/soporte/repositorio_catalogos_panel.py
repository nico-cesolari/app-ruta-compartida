# Archivo: backend/modulos/soporte/repositorio_catalogos_panel.py
"""Fachada de compatibilidad para catálogos del panel administrativo."""

from modulos.soporte.persistencia.catalogos_panel import (
    listar_eventos,
    listar_licencias,
    listar_metodos_pago,
    listar_paquetes,
)

__all__ = [
    "listar_eventos",
    "listar_licencias",
    "listar_metodos_pago",
    "listar_paquetes",
]
