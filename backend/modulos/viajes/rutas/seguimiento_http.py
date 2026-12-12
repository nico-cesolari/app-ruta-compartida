# Archivo: backend/modulos/viajes/rutas/seguimiento_http.py
"""Endpoints HTTP de seguimiento y ubicación de viajes."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.modelos import ConfirmacionPrevencionViajeBody, PosicionGPSBody
from modulos.viajes.casos_uso.seguimiento import ErrorSeguimiento, GestorSeguimientoViaje


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorSeguimiento as error:
        raise HTTPException(
            status_code=error.codigo, detail=error.mensaje
        ) from error


def _endpoint_iniciar(usuario_actual: Callable[..., Any], gestor: GestorSeguimientoViaje):
    def iniciar_seguimiento_http(
        viaje_id: str,
        body: ConfirmacionPrevencionViajeBody,
        usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.iniciar, viaje_id, usuario, body.dict())
    return iniciar_seguimiento_http


def _endpoint_actualizar(usuario_actual: Callable[..., Any], gestor: GestorSeguimientoViaje):
    def actualizar_ubicacion_http(
        viaje_id: str, body: PosicionGPSBody,
        usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.actualizar_ubicacion, viaje_id, body, usuario)
    return actualizar_ubicacion_http


def _endpoint_obtener(usuario_actual: Callable[..., Any], gestor: GestorSeguimientoViaje):
    def obtener_seguimiento_http(
        viaje_id: str, usuario: dict = Depends(usuario_actual)
    ):
        return _ejecutar(gestor.obtener, viaje_id, usuario)
    return obtener_seguimiento_http


def _registrar_rutas(router, usuario_actual, gestor):
    router.add_api_route(
        "/viajes/{viaje_id}/seguimiento/iniciar", _endpoint_iniciar(usuario_actual, gestor),
        methods=["POST"], name="iniciar_seguimiento",
    )
    router.add_api_route(
        "/viajes/{viaje_id}/ubicacion", _endpoint_actualizar(usuario_actual, gestor),
        methods=["POST"], name="actualizar_ubicacion_viaje",
    )
    endpoint = _endpoint_obtener(usuario_actual, gestor)
    router.add_api_route(
        "/viajes/{viaje_id}/ubicacion", endpoint,
        methods=["GET"], name="obtener_seguimiento",
    )
    router.add_api_route(
        "/viajes/{viaje_id}/seguimiento", endpoint,
        methods=["GET"], name="obtener_seguimiento",
    )


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_seguimiento: GestorSeguimientoViaje | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    gestor = gestor_seguimiento or GestorSeguimientoViaje()
    _registrar_rutas(router, usuario_actual, gestor)
    return router
