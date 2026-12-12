# Archivo: backend/modulos/viajes/rutas/estado_viaje.py
# Archivo: backend/modulos/viajes/router_estado_viaje.py
"""Adaptador HTTP de finalización y cancelación de viajes."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.casos_uso.estado_viaje import (
    ErrorEstadoViaje, GestorCancelacionViaje, GestorFinalizacionViaje,
)


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorEstadoViaje as error:
        raise HTTPException(
            status_code=error.codigo, detail=error.mensaje
        ) from error


def _endpoint_finalizar(usuario_actual: Callable[..., Any], gestor: GestorFinalizacionViaje):
    def finalizar_viaje_http(viaje_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.ejecutar, viaje_id, usuario)
    return finalizar_viaje_http


def _endpoint_cancelar(usuario_actual: Callable[..., Any], gestor: GestorCancelacionViaje):
    def cancelar_viaje_http(viaje_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.ejecutar, viaje_id, usuario)
    return cancelar_viaje_http


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_finalizacion: GestorFinalizacionViaje | None = None,
    gestor_cancelacion: GestorCancelacionViaje | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    finalizar = gestor_finalizacion or GestorFinalizacionViaje()
    cancelar = gestor_cancelacion or GestorCancelacionViaje()
    router.add_api_route(
        "/viajes/{viaje_id}/finalizar", _endpoint_finalizar(usuario_actual, finalizar),
        methods=["POST"], name="finalizar_viaje",
    )
    router.add_api_route(
        "/viajes/{viaje_id}/cancelar", _endpoint_cancelar(usuario_actual, cancelar),
        methods=["POST"], name="cancelar_viaje",
    )
    return router
