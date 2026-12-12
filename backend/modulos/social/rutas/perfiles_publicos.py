# Archivo: backend/modulos/social/rutas/perfiles_publicos.py
"""Endpoint HTTP de perfiles públicos del módulo Social."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.social.casos_uso.perfiles_publicos import (
    ErrorPerfilPublico, GestorPerfilesPublicos,
)


def _endpoint_perfil(
    usuario_actual: Callable[..., Any], gestor: GestorPerfilesPublicos,
):
    def obtener_perfil_publico_http(
        usuario_id: str, usuario: dict = Depends(usuario_actual)
    ):
        try:
            return gestor.consultar(usuario_id, usuario)
        except ErrorPerfilPublico as error:
            raise HTTPException(
                status_code=error.codigo, detail=error.mensaje
            ) from error
    return obtener_perfil_publico_http


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Compone el gestor que aplica la política de visibilidad pública."""
    gestor = GestorPerfilesPublicos()
    router = APIRouter(tags=["viajes compartidos"])
    router.add_api_route(
        "/usuarios/{usuario_id}/perfil-publico",
        _endpoint_perfil(usuario_actual, gestor), methods=["GET"],
        name="obtener_perfil_publico",
    )
    return router
