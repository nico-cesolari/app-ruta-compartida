# Archivo: backend/modulos/viajes/rutas/busqueda_viajes.py
"""Rutas HTTP de búsqueda de viajes y viajes del conductor."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from modulos.viajes.casos_uso.busqueda_viajes import (
    ErrorFiltrosViaje, GestorBusquedaViajes, GestorViajesDelConductor,
)


def _endpoint_buscar(usuario_actual: Callable[..., Any], gestor: GestorBusquedaViajes):
    def buscar_viajes_http(
        fecha: str | None = Query(default=None, description="Día de salida, YYYY-MM-DD"),
        desde: str | None = Query(default=None, description="Inicio del rango, YYYY-MM-DD"),
        hasta: str | None = Query(default=None, description="Fin del rango, YYYY-MM-DD"),
        origen: str | None = Query(default=None, max_length=240),
        destino: str | None = Query(default=None, max_length=240),
        evento: str | None = Query(default=None, max_length=160),
        asientos_minimos: int | None = Query(default=None, ge=1, le=20),
        franja_horaria: str | None = Query(default=None, max_length=10),
        tipo_vehiculo: str | None = Query(default=None, max_length=20),
        acepta_mascotas: bool = False,
        acepta_paquetes: bool = False,
        incluir_completos: bool = False,
        cursor: str | None = Query(default=None, max_length=512),
        limit: int = Query(default=200, ge=1, le=200),
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return gestor.ejecutar(
                fecha, desde, hasta, origen, destino, evento,
                incluir_completos, cursor, limit,
                asientos_minimos=asientos_minimos,
                franja_horaria=franja_horaria,
                tipo_vehiculo=tipo_vehiculo,
                acepta_mascotas=acepta_mascotas,
                acepta_paquetes=acepta_paquetes,
                usuario_id=usuario.get("google_id"),
            )
        except ErrorFiltrosViaje as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return buscar_viajes_http


def _endpoint_mis_viajes(usuario_actual: Callable[..., Any], gestor: GestorViajesDelConductor):
    def mis_viajes_http(usuario: dict = Depends(usuario_actual)):
        return gestor.ejecutar(usuario)
    return mis_viajes_http


def _endpoint_mis_viajes_pagina(
    usuario_actual: Callable[..., Any], gestor: GestorViajesDelConductor,
):
    def mis_viajes_pagina_http(
        cursor: str | None = Query(default=None, max_length=512),
        limit: int = Query(default=30, ge=1, le=100),
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return gestor.ejecutar_pagina(usuario, cursor, limit)
        except ErrorFiltrosViaje as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return mis_viajes_pagina_http


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_busqueda: GestorBusquedaViajes | None = None,
    gestor_viajes_conductor: GestorViajesDelConductor | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    busqueda = gestor_busqueda or GestorBusquedaViajes()
    propios = gestor_viajes_conductor or GestorViajesDelConductor()
    router.add_api_route("/viajes", _endpoint_buscar(usuario_actual, busqueda), methods=["GET"], name="buscar_viajes")
    router.add_api_route(
        "/mis-viajes-conductor", _endpoint_mis_viajes(usuario_actual, propios),
        methods=["GET"], name="mis_viajes",
    )
    router.add_api_route(
        "/mis-viajes-conductor/pagina",
        _endpoint_mis_viajes_pagina(usuario_actual, propios),
        methods=["GET"], name="mis_viajes_pagina",
    )
    return router
