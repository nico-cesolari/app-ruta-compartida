# Archivo: backend/modulos/viajes/rutas/solicitudes_viaje.py
"""Endpoints de solicitudes de viaje de pasajeros."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.modelos import SolicitudViajeBody
from modulos.viajes.casos_uso.solicitudes_viaje import (
    ErrorSolicitudViaje, GestorSolicitudesViaje,
)


def crear_router(usuario_actual, gestor=None):
    router = APIRouter(tags=["solicitudes de viaje"])
    servicio = gestor or GestorSolicitudesViaje()

    def crear(body: SolicitudViajeBody, usuario: dict = Depends(usuario_actual)):
        try:
            return servicio.crear(body, usuario)
        except ErrorSolicitudViaje as error:
            raise HTTPException(status_code=error.codigo, detail=str(error)) from error

    def listar(
        modo: Literal["pasajero", "conductor"] | None = None,
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return servicio.listar(usuario, modo=modo)
        except ErrorSolicitudViaje as error:
            raise HTTPException(status_code=error.codigo, detail=str(error)) from error

    def retirar_todas(usuario: dict = Depends(usuario_actual)):
        try:
            return servicio.retirar_todas(usuario)
        except ErrorSolicitudViaje as error:
            raise HTTPException(status_code=error.codigo, detail=str(error)) from error

    def cancelar(alerta_id: str, usuario: dict = Depends(usuario_actual)):
        try:
            return servicio.cancelar(alerta_id, usuario)
        except ErrorSolicitudViaje as error:
            raise HTTPException(status_code=error.codigo, detail=str(error)) from error

    router.add_api_route("/solicitudes-viaje", crear, methods=["POST"], status_code=201)
    router.add_api_route("/solicitudes-viaje", listar, methods=["GET"])
    router.add_api_route("/solicitudes-viaje", retirar_todas, methods=["DELETE"])
    router.add_api_route("/solicitudes-viaje/{alerta_id}", cancelar, methods=["DELETE"])
    return router
