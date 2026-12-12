# Archivo: backend/modulos/soporte/utilidades.py
"""Normalización compartida de búsquedas y límites de paginación en Soporte."""
from __future__ import annotations

from compartido.sql import buscar_patron_like


def buscar_patron(consulta: str) -> str:
    """Alias de compatibilidad para la utilidad SQL compartida."""
    return buscar_patron_like(consulta)


def normalizar_paginacion(limite: int, offset: int) -> tuple[int, int]:
    return max(1, min(limite, 500)), max(0, offset)
