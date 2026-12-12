# Archivo: backend/modulos/viajes/rutas/publicacion.py
"""Endpoint HTTP de publicación de viajes."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.modelos import ViajeBody
from modulos.viajes.casos_uso.publicacion import (
    ConflictoMonedaPublicacion,
    ErrorPublicacion,
    GestorPublicacionViaje,
)


def _endpoint_publicar(usuario_actual: Callable[..., Any], gestor: GestorPublicacionViaje):
    def publicar_viaje_http(body: ViajeBody, usuario: dict = Depends(usuario_actual)):
        try:
            return gestor.ejecutar(body, usuario)
        except ConflictoMonedaPublicacion as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except ErrorPublicacion as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return publicar_viaje_http


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_publicacion: GestorPublicacionViaje | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    gestor = gestor_publicacion or GestorPublicacionViaje()
    router.add_api_route(
        "/viajes", _endpoint_publicar(usuario_actual, gestor), methods=["POST"],
        status_code=201, name="publicar_viaje",
    )
    return router
