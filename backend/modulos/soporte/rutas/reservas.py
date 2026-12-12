# Archivo: backend/modulos/soporte/rutas/reservas.py
"""Adaptador HTTP de consulta administrativa de solicitudes y reservas."""
from __future__ import annotations

from typing import Literal

from fastapi import Header, Query

from modulos.soporte.base import router
from modulos.soporte.casos_uso.reservas_panel import GestorReservasPanel

gestor = GestorReservasPanel()


@router.get(
    "/mobile/soporte/admin/reservas",
    summary="Solicitudes y reservas de pasajeros",
)
def admin_reservas(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    estado: Literal["todos", "pendiente"] = "todos",
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar(q, limit, offset, x_support_admin_token, estado)
