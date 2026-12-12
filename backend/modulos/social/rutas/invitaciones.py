# Archivo: backend/modulos/social/rutas/invitaciones.py
"""Endpoints REST para crear, consultar y responder invitaciones."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends

from modulos.social.adaptadores_http import ejecutar
from modulos.social.modelos import AceptarInvitacionBody
from modulos.social.casos_uso.amistades import GestorInvitaciones


def _endpoint_ver(usuario_actual, gestor: GestorInvitaciones):
    def ver_invitacion_amigo_http(codigo: str, usuario: dict = Depends(usuario_actual)):
        return ejecutar(gestor.ver, codigo, usuario)
    return ver_invitacion_amigo_http


def _endpoint_rechazar(usuario_actual, gestor: GestorInvitaciones):
    def rechazar_invitacion_amigo_http(
        body: AceptarInvitacionBody, usuario: dict = Depends(usuario_actual)
    ):
        return ejecutar(gestor.rechazar, body, usuario)
    return rechazar_invitacion_amigo_http


def _endpoint_crear(usuario_actual, gestor: GestorInvitaciones):
    def crear_invitacion_amigo_http(usuario: dict = Depends(usuario_actual)):
        return gestor.crear(usuario)
    return crear_invitacion_amigo_http


def _endpoint_aceptar(usuario_actual, gestor: GestorInvitaciones):
    def aceptar_invitacion_amigo_http(
        body: AceptarInvitacionBody, usuario: dict = Depends(usuario_actual)
    ):
        return ejecutar(gestor.aceptar, body, usuario)
    return aceptar_invitacion_amigo_http


def _rutas(usuario_actual, gestor):
    return [
        ("/amigos/invitaciones/{codigo}", _endpoint_ver(usuario_actual, gestor), "ver_invitacion_amigo", ["GET"], None),
        ("/amigos/rechazar-invitacion", _endpoint_rechazar(usuario_actual, gestor), "rechazar_invitacion_amigo", ["POST"], None),
        ("/amigos/invitaciones", _endpoint_crear(usuario_actual, gestor), "crear_invitacion_amigo", ["POST"], 201),
        ("/amigos/aceptar-invitacion", _endpoint_aceptar(usuario_actual, gestor), "aceptar_invitacion_amigo", ["POST"], None),
    ]


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Compone un gestor compartido para las operaciones de invitación."""
    gestor = GestorInvitaciones()
    router = APIRouter(tags=["viajes compartidos"])
    for path, endpoint, nombre, methods, status in _rutas(usuario_actual, gestor):
        router.add_api_route(path, endpoint, methods=methods, name=nombre, status_code=status)
    return router
