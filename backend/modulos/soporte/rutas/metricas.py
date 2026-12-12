# Archivo: backend/modulos/soporte/rutas/metricas.py
"""Adaptador privado para métricas históricas de operación y negocio."""
from __future__ import annotations

import os
from typing import Literal

from fastapi import Header, HTTPException, Query

from modulos.observabilidad.metricas_admin import resumen_metricas_admin
from modulos.soporte.base import router
from modulos.soporte.seguridad import _autorizar_admin


@router.get(
    "/mobile/soporte/admin/metricas",
    summary="Métricas técnicas y de negocio por período",
)
def admin_metricas(
    periodo: Literal["1h", "24h", "7d"] = Query(default="24h"),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Expone agregados históricos sin requerir la descarga de solicitudes individuales."""
    _autorizar_admin(x_support_admin_token)
    habilitado = os.getenv("RUTA_COMPARTIDA_ADMIN_METRICAS_ENABLED", "true").strip().lower()
    if habilitado in {"0", "false", "no", "off"}:
        raise HTTPException(status_code=404, detail="La sección de métricas está deshabilitada.")
    try:
        return resumen_metricas_admin(periodo)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
