# Archivo: backend/modulos/viajes/rutas/roles.py
"""Endpoints HTTP para habilitar y consultar roles de cuenta."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.identidad.api import RolesBody
from modulos.viajes.casos_uso.roles import ErrorCambioRoles, GestorRolesViaje


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorCambioRoles as error:
        detalle: str | dict[str, Any] = str(error)

        if error.codigo == "viajes_asociados" and error.cantidad is not None:
            detalle = {
                "codigo": error.codigo,
                "cantidad": error.cantidad,
            }

        raise HTTPException(status_code=409, detail=detalle) from error

def _endpoint_listar(usuario_actual, gestor: GestorRolesViaje):
    def listar_roles_http(usuario: dict = Depends(usuario_actual)):
        return gestor.listar(usuario)
    return listar_roles_http


def _endpoint_actualizar(usuario_actual, gestor: GestorRolesViaje):
    def actualizar_roles_http(body: RolesBody, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.actualizar, body, usuario)
    return actualizar_roles_http


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor_roles: GestorRolesViaje | None = None,
) -> APIRouter:
    """Compone un gestor compartido para lectura y actualización de roles."""
    gestor = gestor_roles or GestorRolesViaje()
    router = APIRouter(tags=["viajes compartidos"])
    router.add_api_route(
        "/roles", _endpoint_listar(usuario_actual, gestor),
        methods=["GET"], name="listar_roles",
    )
    router.add_api_route(
        "/roles", _endpoint_actualizar(usuario_actual, gestor),
        methods=["PUT"], name="actualizar_roles",
    )
    return router
