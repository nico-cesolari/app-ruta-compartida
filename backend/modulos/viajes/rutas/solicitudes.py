# Archivo: backend/modulos/viajes/rutas/solicitudes.py
"""Adaptadores HTTP de solicitudes y reservas.
Las rutas traducen errores y delegan cada operación en su gestor.
"""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.viajes.modelos import DecisionMasivaBody, PuntoEncuentroBody, SolicitudBody
from modulos.viajes.casos_uso.solicitudes import (
    ErrorSolicitud,
    GestorCancelacionSolicitud,
    GestorConsultaSolicitudes,
    GestorDecisionSolicitudes,
    GestorModificacionSolicitud,
    GestorPuntoEncuentro,
)

ESTADOS_HTTP: dict[str, int] = {
    "no_encontrada": 404,
    "sin_permiso": 403,
    "conflicto": 409,
    "dato_invalido": 422,
}


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorSolicitud as error:
        raise HTTPException(
            status_code=ESTADOS_HTTP[error.codigo], detail=error.mensaje
        ) from error


def _endpoint_solicitudes_viaje(usuario_actual, gestor: GestorConsultaSolicitudes):
    def endpoint(viaje_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.listar_por_viaje, viaje_id, usuario)
    return endpoint


def _endpoint_mis_solicitudes(usuario_actual, gestor: GestorConsultaSolicitudes):
    def endpoint(usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.listar_propias, usuario)
    return endpoint


def _endpoint_solicitudes_recibidas(usuario_actual, gestor: GestorConsultaSolicitudes):
    def endpoint(usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.listar_recibidas, usuario)
    return endpoint


def _endpoint_decision_masiva(usuario_actual, gestor: GestorDecisionSolicitudes):
    def endpoint(body: DecisionMasivaBody, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.ejecutar, body, usuario)
    return endpoint


def _endpoint_modificar(usuario_actual, gestor: GestorModificacionSolicitud):
    def endpoint(solicitud_id: str, body: SolicitudBody,
                 usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.ejecutar, solicitud_id, body, usuario)
    return endpoint


def _endpoint_punto_encuentro(usuario_actual, gestor: GestorPuntoEncuentro):
    def endpoint(solicitud_id: str, body: PuntoEncuentroBody,
                 usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.ejecutar, solicitud_id, body, usuario)
    return endpoint


def _endpoint_cancelar(usuario_actual, gestor: GestorCancelacionSolicitud):
    def endpoint(solicitud_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.ejecutar, solicitud_id, usuario)
    return endpoint


def _endpoint_contexto_solicitud(usuario_actual, gestor: GestorConsultaSolicitudes):
    def endpoint(solicitud_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.obtener_contexto, solicitud_id, usuario)
    return endpoint


def _rutas(usuario_actual, gestores):
    return [
        (
            "/viajes/{viaje_id}/solicitudes",
            _endpoint_solicitudes_viaje(usuario_actual, gestores["consulta"]),
            ["GET"],
            "solicitudes_de_viaje",
        ),
        (
            "/mis-solicitudes",
            _endpoint_mis_solicitudes(usuario_actual, gestores["consulta"]),
            ["GET"],
            "mis_solicitudes",
        ),
        (
            "/solicitudes/recibidas",
            _endpoint_solicitudes_recibidas(usuario_actual, gestores["consulta"]),
            ["GET"],
            "solicitudes_recibidas",
        ),
        (
            "/solicitudes/decision-masiva",
            _endpoint_decision_masiva(usuario_actual, gestores["decision"]),
            ["POST"],
            "decidir_solicitudes",
        ),
        (
            "/solicitudes/{solicitud_id}",
            _endpoint_modificar(usuario_actual, gestores["modificacion"]),
            ["PUT"],
            "modificar_solicitud",
        ),
        (
            "/solicitudes/{solicitud_id}/punto-encuentro",
            _endpoint_punto_encuentro(usuario_actual, gestores["punto_encuentro"]),
            ["PUT"],
            "guardar_punto_encuentro",
        ),
        (
            "/solicitudes/{solicitud_id}/cancelar",
            _endpoint_cancelar(usuario_actual, gestores["cancelacion"]),
            ["POST"],
            "cancelar_solicitud",
        ),
        (
            "/solicitudes/{solicitud_id}/contexto",
            _endpoint_contexto_solicitud(usuario_actual, gestores["consulta"]),
            ["GET"],
            "contexto_solicitud",
        ),
    ]


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Construye los gestores una vez y los comparte entre sus endpoints."""
    gestores = {
        "consulta": GestorConsultaSolicitudes(),
        "decision": GestorDecisionSolicitudes(),
        "modificacion": GestorModificacionSolicitud(),
        "punto_encuentro": GestorPuntoEncuentro(),
        "cancelacion": GestorCancelacionSolicitud(),
    }
    router = APIRouter(tags=["viajes compartidos"])
    for path, endpoint, methods, nombre in _rutas(usuario_actual, gestores):
        router.add_api_route(path, endpoint, methods=methods, name=nombre)
    return router
