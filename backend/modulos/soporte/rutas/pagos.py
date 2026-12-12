# Archivo: backend/modulos/soporte/rutas/pagos.py
"""Adaptador HTTP de medios de pago guardados por los usuarios."""
from __future__ import annotations

from fastapi import Header, Query, Request

from modulos.soporte.base import _limitar_envios, router
from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

gestor = GestorCatalogosPanel()


@router.get(
    "/mobile/soporte/admin/pagos",
    summary="Medios de pago guardados por los usuarios",
)
def admin_pagos(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_metodos_pago(q, limit, offset, x_support_admin_token)


@router.get(
    "/mobile/soporte/admin/pagos/senas-excedentes",
    summary="Pagos excedentes de señas que requieren conciliación o reintegro",
)
def admin_pagos_senas_excedentes(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_pagos_sena_excedentes(
        q, limit, offset, x_support_admin_token,
    )


@router.get(
    "/mobile/soporte/admin/pagos/reintegros-sena",
    summary="Cola de señas pendientes de devolución",
)
def admin_pagos_sena_reintegros(
    q: str = Query(default="", max_length=160),
    estado: str | None = Query(default=None, max_length=32),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_pagos_sena_reintegros(
        q, limit, offset, x_support_admin_token, estado,
    )


@router.post(
    "/mobile/soporte/admin/pagos/reintegros-sena/{reintegro_id}/solicitar",
    summary="Solicitar la devolución de una seña aprobada en Mercado Pago",
)
def admin_solicitar_reintegro_sena(
    reintegro_id: str,
    request: Request,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    _limitar_envios(request)
    return gestor.solicitar_reintegro_sena(
        reintegro_id, x_support_admin_token,
    )


@router.get(
    "/mobile/soporte/admin/pagos/reintegros-sena/{reintegro_id}/historial",
    summary="Consultar la auditoría de una devolución",
)
def admin_historial_reintegro_sena(
    reintegro_id: str,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar_historial_reintegro_sena(
        reintegro_id, x_support_admin_token,
    )
