# Archivo: backend/modulos/soporte/rutas/usuarios.py
"""Adaptador HTTP de consulta administrativa de usuarios."""
from __future__ import annotations

from fastapi import Header, Query

from modulos.soporte.base import router
from modulos.soporte.casos_uso.usuarios_panel import GestorUsuariosPanel

gestor = GestorUsuariosPanel()


@router.get(
    "/mobile/soporte/admin/usuarios",
    summary="Usuarios y cuentas de la aplicación",
)
def admin_usuarios(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return gestor.listar(q, limit, offset, x_support_admin_token)
