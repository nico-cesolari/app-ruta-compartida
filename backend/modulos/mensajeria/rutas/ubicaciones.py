# Archivo: backend/modulos/mensajeria/rutas/ubicaciones.py
"""Endpoints HTTP para compartir ubicación en chats."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException

from modulos.mensajeria.modelos_ubicaciones import (
    ActualizarLiveBody, IniciarLiveBody, UbicacionFijaBody,
)
from modulos.mensajeria.casos_uso.ubicaciones import (
    ErrorUbicacion, GestorUbicacionesChat,
)


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorUbicacion as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


def _endpoint_ubicacion_fija(usuario_actual, gestor: GestorUbicacionesChat):
    def endpoint(
        chat_tipo: Literal["viaje", "amigo"], conversacion_id: str,
        body: UbicacionFijaBody, usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.enviar_fija, chat_tipo, conversacion_id, body, usuario)
    return endpoint


def _endpoint_iniciar_live(usuario_actual, gestor: GestorUbicacionesChat):
    def endpoint(
        chat_tipo: Literal["viaje", "amigo"], conversacion_id: str,
        body: IniciarLiveBody, usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.iniciar, chat_tipo, conversacion_id, body, usuario)
    return endpoint


def _endpoint_actualizar_live(usuario_actual, gestor: GestorUbicacionesChat):
    def endpoint(
        chat_tipo: Literal["viaje", "amigo"], conversacion_id: str, sesion_id: str,
        body: ActualizarLiveBody, usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.actualizar, chat_tipo, conversacion_id, sesion_id, body, usuario)
    return endpoint


def _endpoint_obtener_live(usuario_actual, gestor: GestorUbicacionesChat):
    def endpoint(
        chat_tipo: Literal["viaje", "amigo"], conversacion_id: str,
        usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.obtener, chat_tipo, conversacion_id, usuario)
    return endpoint


def _endpoint_detener_live(usuario_actual, gestor: GestorUbicacionesChat):
    def endpoint(
        chat_tipo: Literal["viaje", "amigo"], conversacion_id: str, sesion_id: str,
        usuario: dict = Depends(usuario_actual),
    ):
        return _ejecutar(gestor.detener, chat_tipo, conversacion_id, sesion_id, usuario)
    return endpoint


def _rutas(usuario_actual, gestor):
    base = "/chat/{chat_tipo}/{conversacion_id}"
    return [
        (base + "/ubicacion", _endpoint_ubicacion_fija(usuario_actual, gestor), ["POST"], "enviar_ubicacion_fija", 201),
        (base + "/ubicacion-tiempo-real", _endpoint_iniciar_live(usuario_actual, gestor), ["POST"], "iniciar_ubicacion_tiempo_real", 201),
        (base + "/ubicacion-tiempo-real/{sesion_id}", _endpoint_actualizar_live(usuario_actual, gestor), ["PUT"], "actualizar_ubicacion_tiempo_real", None),
        (base + "/ubicacion-tiempo-real", _endpoint_obtener_live(usuario_actual, gestor), ["GET"], "obtener_ubicaciones_tiempo_real", None),
        (base + "/ubicacion-tiempo-real/{sesion_id}", _endpoint_detener_live(usuario_actual, gestor), ["DELETE"], "detener_ubicacion_tiempo_real", None),
    ]


def crear_router(
    usuario_actual: Callable[..., Any],
    gestor: GestorUbicacionesChat | None = None,
) -> APIRouter:
    """Compone un gestor compartido por las operaciones de ubicación."""
    destino = gestor or GestorUbicacionesChat()
    router = APIRouter(tags=["ubicación en chat"])
    for path, endpoint, methods, nombre, status in _rutas(usuario_actual, destino):
        router.add_api_route(path, endpoint, methods=methods, name=nombre, status_code=status)
    return router
