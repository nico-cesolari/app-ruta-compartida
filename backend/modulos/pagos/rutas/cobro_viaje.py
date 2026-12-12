# Archivo: backend/modulos/pagos/rutas/cobro_viaje.py
"""Adaptador HTTP de QR y confirmaciones de cobro de viajes."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.pagos.casos_uso.cobros_viaje import ErrorCobroViaje, GestorCobrosViaje


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorCobroViaje as error:
        raise HTTPException(
            status_code=error.codigo, detail=error.mensaje
        ) from error


def _endpoint_listar(usuario_actual: Callable[..., Any], gestor: GestorCobrosViaje):
    def listar_cobros_viaje_http(viaje_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.listar, viaje_id, usuario)
    return listar_cobros_viaje_http


def _endpoint_qr(usuario_actual: Callable[..., Any], gestor: GestorCobrosViaje):
    def qr_cobro_viaje(viaje_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.generar_qr, viaje_id, usuario)
    return qr_cobro_viaje


def _endpoint_confirmar(usuario_actual: Callable[..., Any], gestor: GestorCobrosViaje):
    def confirmar_cobro_pasajero_http(
        viaje_id: str, pasajero_id: str, usuario: dict = Depends(usuario_actual)
    ):
        return _ejecutar(gestor.confirmar, viaje_id, pasajero_id, usuario)
    return confirmar_cobro_pasajero_http


def _registrar_rutas(router, usuario_actual, gestor):
    router.add_api_route(
        "/viajes/{viaje_id}/cobros", _endpoint_listar(usuario_actual, gestor),
        methods=["GET"], name="listar_cobros_viaje",
    )
    router.add_api_route(
        "/viajes/{viaje_id}/qr-cobro", _endpoint_qr(usuario_actual, gestor),
        methods=["POST"], name="qr_cobro_viaje",
    )
    router.add_api_route(
        "/viajes/{viaje_id}/cobros/{pasajero_id}/confirmar",
        _endpoint_confirmar(usuario_actual, gestor), methods=["POST"],
        name="confirmar_cobro_pasajero",
    )


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_cobros: GestorCobrosViaje | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    gestor = gestor_cobros or GestorCobrosViaje()
    _registrar_rutas(router, usuario_actual, gestor)
    return router
