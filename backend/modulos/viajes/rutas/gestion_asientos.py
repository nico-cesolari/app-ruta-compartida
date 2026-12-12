# Archivo: backend/modulos/viajes/rutas/gestion_asientos.py
"""Endpoints HTTP para la administración de asientos de un viaje."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.modelos import GestionarAsientosBody
from modulos.viajes.casos_uso.gestion_asientos import (
    ErrorGestionAsientos, GestorGestionAsientos,
)

ESTADOS_HTTP = {"no_encontrado": 404, "conflicto": 409, "dato_invalido": 422}


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorGestionAsientos as error:
        raise HTTPException(
            status_code=ESTADOS_HTTP[error.codigo], detail=error.mensaje
        ) from error


def _endpoint_actualizar(
    usuario_actual: Callable[..., Any], gestor: GestorGestionAsientos
):
    def actualizar_asientos(
        viaje_id: str, body: GestionarAsientosBody,
        usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.ejecutar, viaje_id, body, usuario)
    return actualizar_asientos


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_asientos: GestorGestionAsientos | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    gestor = gestor_asientos or GestorGestionAsientos()
    router.add_api_route(
        "/viajes/{viaje_id}/asientos", _endpoint_actualizar(usuario_actual, gestor),
        methods=["PUT"], name="actualizar_asientos_viaje",
    )
    return router
