# Archivo: backend/modulos/viajes/rutas/publicacion.py
"""Endpoint HTTP de publicación de viajes."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from modulos.viajes.modelos import LoteViajesBody, RutasAlternativasBody, ViajeBody
from modulos.viajes.proveedor_rutas import calcular_rutas_alternativas
from modulos.viajes.proveedor_ubicaciones import (
    buscar_sugerencias_ubicacion,
    obtener_ubicacion_por_place_id,
    obtener_ubicacion_por_coordenadas,
)
from modulos.viajes.casos_uso.publicacion import (
    ConflictoMonedaPublicacion,
    ErrorPublicacion,
    GestorPublicacionViaje,
)


def _endpoint_publicar(usuario_actual: Callable[..., Any], gestor: GestorPublicacionViaje):
    def publicar_viaje_http(body: ViajeBody, usuario: dict = Depends(usuario_actual)):
        try:
            return gestor.ejecutar(body, usuario)
        except ConflictoMonedaPublicacion as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except ErrorPublicacion as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return publicar_viaje_http


def _endpoint_publicar_lote(usuario_actual: Callable[..., Any], gestor: GestorPublicacionViaje):
    def publicar_viajes_http(body: LoteViajesBody, usuario: dict = Depends(usuario_actual)):
        try:
            return {"viajes": gestor.ejecutar_lote(body.viaje, body.fechas_salida, usuario)}
        except ConflictoMonedaPublicacion as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except ErrorPublicacion as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return publicar_viajes_http


def _endpoint_rutas_alternativas(usuario_actual: Callable[..., Any]):
    def rutas_alternativas_http(body: RutasAlternativasBody, usuario: dict = Depends(usuario_actual)):
        try:
            rutas = calcular_rutas_alternativas(body.origen.model_dump(), body.destino.model_dump())
        except RuntimeError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        if not rutas:
            raise HTTPException(status_code=404, detail="Google Maps no encontró un recorrido para esos puntos.")
        return {"rutas": rutas}
    return rutas_alternativas_http


def _endpoint_autocompletar_ubicacion(usuario_actual: Callable[..., Any]):
    def autocompletar_ubicacion_http(
        consulta: str = Query(..., min_length=3, max_length=180),
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return {"sugerencias": buscar_sugerencias_ubicacion(consulta)}
        except RuntimeError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return autocompletar_ubicacion_http


def _endpoint_detalle_ubicacion(usuario_actual: Callable[..., Any]):
    def detalle_ubicacion_http(
        place_id: str = Query(..., min_length=4, max_length=300),
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return {"ubicacion": obtener_ubicacion_por_place_id(place_id)}
        except RuntimeError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return detalle_ubicacion_http


def _endpoint_reversa_ubicacion(usuario_actual: Callable[..., Any]):
    def reversa_ubicacion_http(
        latitud: float = Query(..., ge=-90, le=90),
        longitud: float = Query(..., ge=-180, le=180),
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return {"ubicacion": obtener_ubicacion_por_coordenadas(latitud, longitud)}
        except RuntimeError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return reversa_ubicacion_http


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_publicacion: GestorPublicacionViaje | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    gestor = gestor_publicacion or GestorPublicacionViaje()
    router.add_api_route(
        "/viajes", _endpoint_publicar(usuario_actual, gestor), methods=["POST"],
        status_code=201, name="publicar_viaje",
    )
    router.add_api_route(
        "/viajes/lote", _endpoint_publicar_lote(usuario_actual, gestor),
        methods=["POST"], status_code=201, name="publicar_viajes_lote",
    )
    router.add_api_route(
        "/viajes/rutas/alternativas", _endpoint_rutas_alternativas(usuario_actual),
        methods=["POST"], status_code=200, name="obtener_rutas_alternativas_publicacion",
    )
    router.add_api_route(
        "/viajes/ubicaciones/autocompletar", _endpoint_autocompletar_ubicacion(usuario_actual),
        methods=["GET"], status_code=200, name="autocompletar_ubicacion_publicacion",
    )
    router.add_api_route(
        "/viajes/ubicaciones/detalle", _endpoint_detalle_ubicacion(usuario_actual),
        methods=["GET"], status_code=200, name="detalle_ubicacion_publicacion",
    )
    router.add_api_route(
        "/viajes/ubicaciones/reversa", _endpoint_reversa_ubicacion(usuario_actual),
        methods=["GET"], status_code=200, name="reversa_ubicacion_publicacion",
    )
    return router
