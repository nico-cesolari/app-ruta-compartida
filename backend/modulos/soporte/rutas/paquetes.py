# Archivo: backend/modulos/soporte/rutas/paquetes.py
"""Adaptador HTTP de paquetes, reservas y pagos de señas."""
from __future__ import annotations

from fastapi import Header, Query

from modulos.soporte.base import router
from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

gestor = GestorCatalogosPanel()


@router.get(
    "/mobile/soporte/admin/paquetes",
    summary="Paquetes, reservas y pagos de señas",
)
def admin_paquetes(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_paquetes(q, limit, offset, x_support_admin_token)
