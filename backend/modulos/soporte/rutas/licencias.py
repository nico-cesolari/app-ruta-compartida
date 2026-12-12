# Archivo: backend/modulos/soporte/rutas/licencias.py
"""Adaptador HTTP de documentación y verificación de conductores."""
from __future__ import annotations

from fastapi import Header, Query
from pydantic import BaseModel, Field

from modulos.soporte.base import router
from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

gestor = GestorCatalogosPanel()


class RevisionLicenciaBody(BaseModel):
    aprobada: bool
    motivo: str = Field(default="", max_length=500)


@router.get(
    "/mobile/soporte/admin/licencias",
    summary="Documentación y verificación de conductores",
)
def admin_licencias(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_licencias(q, limit, offset, x_support_admin_token)


@router.post(
    "/mobile/soporte/admin/licencias/{usuario_id}/revision",
    summary="Aprobar o rechazar manualmente una licencia",
)
def revisar_licencia(
    usuario_id: str,
    body: RevisionLicenciaBody,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.revisar_licencia(
        usuario_id, body.aprobada, body.motivo, x_support_admin_token,
    )
