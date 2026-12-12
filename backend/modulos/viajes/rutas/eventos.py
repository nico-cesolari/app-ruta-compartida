# Archivo: backend/modulos/viajes/rutas/eventos.py
"""Endpoints HTTP del catálogo de eventos."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from modulos.viajes.modelos import EventoBody
from modulos.viajes.casos_uso.eventos import ErrorEvento, GestorEventos
from modulos.viajes.utilidades import validar_fecha, validar_dia

ESTADOS_HTTP = {"no_encontrado": 404, "dato_invalido": 422}


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorEvento as error:
        raise HTTPException(
            status_code=ESTADOS_HTTP[error.codigo], detail=error.mensaje
        ) from error


def _endpoint_buscar(usuario_actual: Callable[..., Any], gestor: GestorEventos):
    def buscar_eventos(
        buscar: str | None = Query(default=None, max_length=160),
        desde: str | None = None,
        hasta: str | None = None,
        usuario: dict = Depends(usuario_actual),
    ):
        inicio = validar_dia(desde, "desde") if desde else None
        fin = validar_dia(hasta, "hasta") if hasta else None
        return _ejecutar(gestor.listar, buscar, inicio, fin, usuario.get('google_id'))
    return buscar_eventos


def _endpoint_viajes_asociados(
    usuario_actual: Callable[..., Any], gestor: GestorEventos,
):
    def viajes_asociados(evento_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(
            gestor.viajes_asociados, evento_id, usuario.get("google_id"),
        )
    return viajes_asociados


def _endpoint_crear(usuario_actual: Callable[..., Any], gestor: GestorEventos):
    def crear_evento_http(body: EventoBody, usuario: dict = Depends(usuario_actual)):
        fecha = validar_fecha(body.fecha_inicio, "fecha_inicio") if body.fecha_inicio else None
        return _ejecutar(gestor.crear, body, usuario, fecha)
    return crear_evento_http


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Compone un gestor de eventos compartido por los tres endpoints."""
    gestor = GestorEventos()
    router = APIRouter(tags=["viajes compartidos"])
    router.add_api_route(
        "/eventos", _endpoint_buscar(usuario_actual, gestor), methods=["GET"],
    )
    router.add_api_route(
        "/eventos/{evento_id}/viajes",
        _endpoint_viajes_asociados(usuario_actual, gestor), methods=["GET"],
        name="viajes_asociados_evento",
    )
    router.add_api_route(
        "/eventos", _endpoint_crear(usuario_actual, gestor), methods=["POST"],
        status_code=201, name="crear_evento",
    )
    return router
