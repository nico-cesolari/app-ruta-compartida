# Archivo: backend/modulos/social/rutas/bloqueos.py
"""Endpoints HTTP para consultar y administrar bloqueos de usuarios."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.social.casos_uso.bloqueos import ErrorBloqueo, GestorBloqueos

ESTADOS_HTTP = {"dato_invalido": 422, "no_encontrado": 404}


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorBloqueo as error:
        raise HTTPException(
            status_code=ESTADOS_HTTP[error.codigo], detail=error.mensaje
        ) from error


def _endpoint_estado(usuario_actual: Callable[..., Any], gestor: GestorBloqueos):
    def estado_bloqueo_http(usuario_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.consultar_estado, usuario_id, usuario)
    return estado_bloqueo_http


def _endpoint_bloquear(usuario_actual: Callable[..., Any], gestor: GestorBloqueos):
    def bloquear_usuario_http(usuario_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.bloquear, usuario_id, usuario)
    return bloquear_usuario_http


def _endpoint_desbloquear(usuario_actual: Callable[..., Any], gestor: GestorBloqueos):
    def desbloquear_usuario_http(usuario_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.desbloquear, usuario_id, usuario)
    return desbloquear_usuario_http


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Compone un gestor compartido por las operaciones de bloqueos."""
    gestor = GestorBloqueos()
    router = APIRouter(tags=["social"])
    _registrar_rutas(router, usuario_actual, gestor)
    return router


def _registrar_rutas(router, usuario_actual, gestor):
    router.add_api_route(
        "/usuarios/{usuario_id}/bloqueo",
        _endpoint_estado(usuario_actual, gestor), methods=["GET"],
        name="estado_bloqueo_usuario",
    )
    router.add_api_route(
        "/usuarios/{usuario_id}/bloquear",
        _endpoint_bloquear(usuario_actual, gestor), methods=["POST"],
        status_code=201, name="bloquear_usuario",
    )
    router.add_api_route(
        "/usuarios/{usuario_id}/bloquear",
        _endpoint_desbloquear(usuario_actual, gestor), methods=["DELETE"],
        name="desbloquear_usuario",
    )
