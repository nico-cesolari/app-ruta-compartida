# Archivo: backend/modulos/soporte/rutas/resumen.py
"""Adaptador HTTP del resumen general de métricas administrativas."""
from __future__ import annotations

from fastapi import Header

from modulos.soporte.base import router
from modulos.soporte.casos_uso.resumen import GestorResumenSoporte

gestor = GestorResumenSoporte()


@router.get(
    "/mobile/soporte/admin/overview",
    summary="Resumen general del producto",
)
def admin_overview(
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.consultar(x_support_admin_token)
