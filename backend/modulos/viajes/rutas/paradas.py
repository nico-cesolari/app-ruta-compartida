# Archivo: backend/modulos/viajes/rutas/paradas.py
"""Adaptador HTTP para administrar las paradas de un viaje."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.modelos import EstadoParadaBody, ParadaBody
from modulos.viajes.casos_uso.paradas import ErrorParada, GestorParadas


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorParada as error:
        raise HTTPException(
            status_code=error.codigo, detail=error.mensaje
        ) from error


def _endpoint_listar(usuario_actual: Callable[..., Any], gestor: GestorParadas):
    def listar_paradas_http(viaje_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.listar, viaje_id, usuario)
    return listar_paradas_http


def _endpoint_agregar(usuario_actual: Callable[..., Any], gestor: GestorParadas):
    def agregar_parada_http(
        viaje_id: str, body: ParadaBody, usuario: dict = Depends(usuario_actual)
    ):
        return _ejecutar(gestor.agregar, viaje_id, body, usuario)
    return agregar_parada_http


def _endpoint_actualizar(usuario_actual: Callable[..., Any], gestor: GestorParadas):
    def actualizar_estado_parada_http(
        viaje_id: str, parada_id: str, body: EstadoParadaBody,
        usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.actualizar_estado, viaje_id, parada_id, body, usuario)
    return actualizar_estado_parada_http


def _endpoint_eliminar(usuario_actual: Callable[..., Any], gestor: GestorParadas):
    def eliminar_parada_http(
        viaje_id: str, parada_id: str, usuario: dict = Depends(usuario_actual)
    ):
        return _ejecutar(gestor.eliminar, viaje_id, parada_id, usuario)
    return eliminar_parada_http


def _rutas(usuario_actual: Callable[..., Any], gestor: GestorParadas):
    return [
        ("/viajes/{viaje_id}/paradas", _endpoint_listar(usuario_actual, gestor), ["GET"], "listar_paradas_viaje", None),
        ("/viajes/{viaje_id}/paradas", _endpoint_agregar(usuario_actual, gestor), ["POST"], "agregar_parada_viaje", 201),
        ("/viajes/{viaje_id}/paradas/{parada_id}/estado", _endpoint_actualizar(usuario_actual, gestor), ["POST"], "actualizar_estado_parada", None),
        ("/viajes/{viaje_id}/paradas/{parada_id}", _endpoint_eliminar(usuario_actual, gestor), ["DELETE"], "eliminar_parada_viaje", None),
    ]


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_paradas: GestorParadas | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    gestor = gestor_paradas or GestorParadas()
    for path, endpoint, methods, nombre, status in _rutas(usuario_actual, gestor):
        router.add_api_route(path, endpoint, methods=methods, name=nombre, status_code=status)
    return router
