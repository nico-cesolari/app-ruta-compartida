# Archivo: backend/modulos/viajes/rutas/pasajeros_guardados.py
"""Endpoints de la libreta de pasajeros guardados para reservas."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.modelos import PasajeroBody
from modulos.viajes.casos_uso.pasajeros_guardados import (
    ErrorPasajeroGuardado, GestorPasajerosGuardados,
)


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorPasajeroGuardado as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


def _endpoint_listar(usuario_actual: Callable[..., Any], gestor: GestorPasajerosGuardados):
    def listar_pasajeros_http(usuario: dict = Depends(usuario_actual)):
        return gestor.listar(usuario)
    return listar_pasajeros_http


def _endpoint_guardar(usuario_actual: Callable[..., Any], gestor: GestorPasajerosGuardados):
    def guardar_pasajero_http(
        body: PasajeroBody, usuario: dict = Depends(usuario_actual)
    ):
        return gestor.guardar(body, usuario)
    return guardar_pasajero_http


def _endpoint_eliminar(usuario_actual: Callable[..., Any], gestor: GestorPasajerosGuardados):
    def eliminar_pasajero_http(
        pasajero_guardado_id: str, usuario: dict = Depends(usuario_actual)
    ):
        return _ejecutar(gestor.eliminar, pasajero_guardado_id, usuario)
    return eliminar_pasajero_http


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Compone un gestor compartido por las operaciones de la libreta."""
    gestor = GestorPasajerosGuardados()
    router = APIRouter(tags=["viajes compartidos"])
    router.add_api_route(
        "/me/pasajeros-guardados", _endpoint_listar(usuario_actual, gestor),
        methods=["GET"], name="listar_pasajeros_guardados",
    )
    router.add_api_route(
        "/me/pasajeros-guardados", _endpoint_guardar(usuario_actual, gestor),
        methods=["POST"], status_code=201, name="guardar_pasajero",
    )
    router.add_api_route(
        "/me/pasajeros-guardados/{pasajero_guardado_id}",
        _endpoint_eliminar(usuario_actual, gestor), methods=["DELETE"],
        name="eliminar_pasajero_guardado",
    )
    return router
