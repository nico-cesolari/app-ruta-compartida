# Archivo: backend/modulos/viajes/rutas/solicitudes_creacion.py
"""Adaptador HTTP para crear solicitudes de reserva."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException

from modulos.viajes.modelos import SolicitudBody
from modulos.viajes.casos_uso.solicitudes_creacion import (
    ErrorSolicitudCreacion, GestorCreacionSolicitud,
)


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorSolicitudCreacion as error:
        raise HTTPException(
            status_code=error.codigo, detail=error.mensaje
        ) from error


def _endpoint_solicitar(usuario_actual: Callable[..., Any], gestor: GestorCreacionSolicitud):
    def solicitar_reserva_http(
        viaje_id: str, body: SolicitudBody,
        usuario: dict = Depends(usuario_actual),
        clave_idempotencia: str | None = Header(default=None, alias="Idempotency-Key"),
    ):
        return _ejecutar(
            gestor.ejecutar, viaje_id, body, usuario, clave_idempotencia,
        )
    return solicitar_reserva_http


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    gestor = GestorCreacionSolicitud()
    router.add_api_route(
        "/viajes/{viaje_id}/solicitudes",
        _endpoint_solicitar(usuario_actual, gestor),
        methods=["POST"], status_code=201, name="solicitar_reserva",
    )
    return router
