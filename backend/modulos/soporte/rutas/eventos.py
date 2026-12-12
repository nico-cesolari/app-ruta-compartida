# Archivo: backend/modulos/soporte/rutas/eventos.py
"""Adaptador HTTP de eventos creados en la aplicación."""
from __future__ import annotations

from fastapi import Header, Query, Request

from modulos.soporte.base import router
from modulos.soporte.modelos import ModeracionEvento
from modulos.soporte.seguridad import _limitar_envios
from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

gestor = GestorCatalogosPanel()


@router.patch(
    "/mobile/soporte/admin/eventos/{evento_id}/moderacion",
    summary="Aprobar o rechazar un evento creado por usuarios",
)
def admin_moderar_evento(
    evento_id: str,
    body: ModeracionEvento,
    request: Request,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    _limitar_envios(request)
    return gestor.moderar_evento(evento_id, body.estado, x_support_admin_token)


@router.get(
    "/mobile/soporte/admin/eventos",
    summary="Eventos creados en la aplicación",
)
def admin_eventos(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_eventos(q, limit, offset, x_support_admin_token)
