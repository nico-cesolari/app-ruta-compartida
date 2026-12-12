# Archivo: backend/modulos/soporte/rutas/actividad.py
"""Adaptadores HTTP de actividad y notificaciones administrativas."""
from __future__ import annotations

from fastapi import Header, Query

from modulos.soporte.base import router
from modulos.soporte.casos_uso.actividad_panel import GestorActividadPanel

gestor = GestorActividadPanel()


@router.get(
    "/mobile/soporte/admin/actividad",
    summary="Historial de acciones de la app",
)
def admin_actividad(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=250, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_actividad(q, limit, offset, x_support_admin_token)


@router.get(
    "/mobile/soporte/admin/notificaciones",
    summary="Notificaciones generadas por la aplicación",
)
def admin_notificaciones(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_notificaciones(q, limit, offset, x_support_admin_token)
