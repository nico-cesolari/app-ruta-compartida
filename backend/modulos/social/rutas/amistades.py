# Archivo: backend/modulos/social/rutas/amistades.py
"""Endpoints REST de amistades y solicitudes recibidas."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends

from modulos.social.adaptadores_http import ejecutar
from modulos.social.casos_uso.amistades import GestorAmistades


def _endpoint_listar_amigos(usuario_actual, gestor: GestorAmistades):
    def listar_amigos_http(usuario: dict = Depends(usuario_actual)):
        return gestor.listar_amigos(usuario)
    return listar_amigos_http


def _endpoint_listar_solicitudes(usuario_actual, gestor: GestorAmistades):
    def listar_solicitudes_amigos_http(usuario: dict = Depends(usuario_actual)):
        return gestor.listar_solicitudes(usuario)
    return listar_solicitudes_amigos_http


def _endpoint_aceptar(usuario_actual, gestor: GestorAmistades):
    def aceptar_solicitud_amistad_http(
        solicitud_id: str, usuario: dict = Depends(usuario_actual)
    ):
        return ejecutar(gestor.aceptar_solicitud, solicitud_id, usuario)
    return aceptar_solicitud_amistad_http


def _endpoint_rechazar(usuario_actual, gestor: GestorAmistades):
    def rechazar_solicitud_amistad_http(
        solicitud_id: str, usuario: dict = Depends(usuario_actual)
    ):
        return ejecutar(gestor.rechazar_solicitud, solicitud_id, usuario)
    return rechazar_solicitud_amistad_http


def _rutas(usuario_actual, gestor):
    return [
        ("/amigos", _endpoint_listar_amigos(usuario_actual, gestor), "listar_amigos", ["GET"]),
        ("/amigos/solicitudes", _endpoint_listar_solicitudes(usuario_actual, gestor), "listar_solicitudes_amigos", ["GET"]),
        ("/amigos/solicitudes/{solicitud_id}/aceptar", _endpoint_aceptar(usuario_actual, gestor), "aceptar_solicitud_amistad", ["POST"]),
        ("/amigos/solicitudes/{solicitud_id}/rechazar", _endpoint_rechazar(usuario_actual, gestor), "rechazar_solicitud_amistad", ["POST"]),
    ]


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Compone un gestor compartido para las operaciones de amistad."""
    gestor = GestorAmistades()
    router = APIRouter(tags=["viajes compartidos"])
    for path, endpoint, nombre, methods in _rutas(usuario_actual, gestor):
        router.add_api_route(path, endpoint, methods=methods, name=nombre)
    return router
