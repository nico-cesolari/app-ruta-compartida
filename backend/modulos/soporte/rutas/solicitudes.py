# Archivo: backend/modulos/soporte/rutas/solicitudes.py
"""Endpoint privado para consultar solicitudes HTTP recientes."""
from __future__ import annotations

import re
from typing import Literal

from fastapi import Header, HTTPException, Query

from modulos.observabilidad.solicitudes_recientes import (
    listar_solicitudes,
    resumen_solicitudes,
)
from modulos.soporte.base import router
from modulos.soporte.seguridad import _autorizar_admin


@router.get(
    "/mobile/soporte/admin/solicitudes",
    summary="Solicitudes HTTP recientes para diagnóstico",
)
def admin_solicitudes(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=50, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
    metodo: str = Query(default="", max_length=10),
    clase_estado: Literal["all", "success", "client_error", "server_error"] = "all",
    solo_lentas: bool = False,
    umbral_ms: float = Query(default=500, ge=100, le=30000),
    origen_hmac: str = Query(default="", max_length=16),
    desde: str = Query(default="", max_length=10),
    hasta: str = Query(default="", max_length=10),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Devuelve metadatos de requests sin cuerpos ni credenciales."""
    _autorizar_admin(x_support_admin_token)
    if origen_hmac and not re.fullmatch(r"[a-f0-9]{16}", origen_hmac):
        raise HTTPException(status_code=422, detail="La huella de origen no es válida.")
    for fecha in (desde, hasta):
        if fecha and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", fecha):
            raise HTTPException(status_code=422, detail="El rango de fechas no es válido.")
    if desde and hasta and desde > hasta:
        raise HTTPException(status_code=422, detail="El rango de fechas está invertido.")
    items, total = listar_solicitudes(
        consulta=q,
        limite=limit,
        offset=offset,
        metodo=metodo,
        clase_estado=clase_estado,
        solo_lentas=solo_lentas,
        umbral_ms=umbral_ms,
        origen_hmac=origen_hmac,
        fecha_desde=desde,
        fecha_hasta=hasta,
    )
    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
        "resumen": resumen_solicitudes(),
    }
