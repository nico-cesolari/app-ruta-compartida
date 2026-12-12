# Archivo: backend/modulos/viajes/rutas/calificaciones.py
"""Adaptadores HTTP para consultas y registro de calificaciones de viajes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from modulos.viajes.modelos import CalificacionBody
from modulos.viajes.casos_uso.calificaciones import (
    ErrorCalificacion,
    GestorCalificaciones,
)


def crear_router(usuario_actual) -> APIRouter:
    """Registra endpoints de calificaciones con dependencias de identidad."""
    router = APIRouter(tags=["viajes compartidos"])
    gestor = GestorCalificaciones()
    router.add_api_route(
        "/calificaciones/pendientes", _endpoint_pendientes(usuario_actual, gestor), methods=["GET"]
    )
    router.add_api_route(
        "/viajes/{viaje_id}/calificaciones", _endpoint_calificar(usuario_actual, gestor),
        methods=["POST"], status_code=201,
    )
    return router


def _endpoint_pendientes(usuario_actual, gestor: GestorCalificaciones):
    def listar_calificaciones_pendientes_http(
        viaje_id: str | None = Query(default=None, max_length=64),
        usuario: dict = Depends(usuario_actual),
    ):
        return gestor.listar_pendientes(usuario, viaje_id)
    return listar_calificaciones_pendientes_http


def _endpoint_calificar(usuario_actual, gestor: GestorCalificaciones):
    def calificar_participante_http(
        viaje_id: str,
        body: CalificacionBody,
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return gestor.calificar(viaje_id, body, usuario)
        except ErrorCalificacion as error:
            raise HTTPException(
                status_code=error.codigo, detail=error.mensaje,
            ) from error
    return calificar_participante_http
