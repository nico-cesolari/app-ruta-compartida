# Archivo: backend/modulos/soporte/rutas/conductores_seguridad.py
"""Adaptador HTTP de señales comunitarias para revisión de conductores."""
from __future__ import annotations

from fastapi import Header, Query

from modulos.soporte.base import router
from modulos.soporte.casos_uso.conductores_seguridad import GestorConductoresSeguridad

gestor = GestorConductoresSeguridad()


@router.get(
    "/mobile/soporte/admin/conductores-seguridad",
    summary="Señales comunitarias y revisiones de conductores",
)
def admin_conductores_seguridad(
    q: str = Query(default="", max_length=160),
    prioridad: str = Query(default="todas", max_length=12),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar(q, prioridad, limit, offset, x_support_admin_token)
