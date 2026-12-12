# Archivo: backend/modulos/soporte/rutas/calificaciones.py
"""Consulta administrativa de calificaciones y comentarios."""
from __future__ import annotations

from fastapi import Header, Query

from modulos.soporte.base import router
from modulos.soporte.casos_uso.calificaciones_panel import GestorCalificacionesPanel

gestor = GestorCalificacionesPanel()


@router.get("/mobile/soporte/admin/calificaciones", summary="Calificaciones y comentarios")
def admin_calificaciones(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Delega la consulta y autorización al gestor del panel."""
    return gestor.consultar(q, limit, offset, x_support_admin_token)
