# Archivo: backend/compartido/sql.py
"""Utilidades SQL compartidas para consultas LIKE seguras."""

from __future__ import annotations


def escapar_like(valor: object) -> str:
    """Escapa barra, porcentaje y guion bajo para búsquedas SQL literales."""
    return str(valor or "").replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def buscar_patron_like(consulta: object) -> str:
    """Construye un patrón de subcadena sin aceptar comodines del usuario."""
    return "%" + escapar_like(str(consulta or "").strip().lower()) + "%"
