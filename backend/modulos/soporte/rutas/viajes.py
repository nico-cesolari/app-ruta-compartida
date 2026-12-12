# Archivo: backend/modulos/soporte/rutas/viajes.py
"""Adaptador HTTP de consulta administrativa de viajes."""
from __future__ import annotations

from fastapi import Header, Query

from modulos.soporte.base import router
from modulos.soporte.casos_uso.viajes_panel import GestorViajesPanel

gestor = GestorViajesPanel()


@router.get(
    "/mobile/soporte/admin/viajes",
    summary="Viajes publicados y su estado",
)
def admin_viajes(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar(q, limit, offset, x_support_admin_token)
