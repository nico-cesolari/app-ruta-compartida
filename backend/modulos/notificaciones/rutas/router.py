# Archivo: backend/modulos/notificaciones/rutas/router.py
"""Adaptadores HTTP de tokens push, notificaciones e historial personal."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from modulos.notificaciones.modelos import PushTokenBody, PushTokenBajaBody
from modulos.notificaciones.casos_uso.bandeja import GestorBandejaNotificaciones
from modulos.notificaciones.paginacion import ErrorCursorNotificaciones
from modulos.notificaciones.rutas.email import router as router_baja_email


def crear_router(usuario_actual) -> APIRouter:
    """Compone un gestor de aplicación para la bandeja autenticada."""
    gestor = GestorBandejaNotificaciones()
    router = APIRouter(tags=["viajes compartidos"])
    _registrar_rutas_push(router, usuario_actual, gestor)
    _registrar_rutas_bandeja(router, usuario_actual, gestor)
    _registrar_rutas_historial(router, usuario_actual, gestor)
    router.include_router(router_baja_email)
    return router


def _registrar_rutas_push(router, usuario_actual, gestor) -> None:
    router.add_api_route(
        "/me/push-token", _endpoint_registrar_push(usuario_actual, gestor),
        methods=["POST"], status_code=201,
    )
    router.add_api_route(
        "/me/push-token/baja", _endpoint_baja_push(usuario_actual, gestor),
        methods=["POST"],
    )


def _registrar_rutas_bandeja(router, usuario_actual, gestor) -> None:
    router.add_api_route(
        "/notificaciones/resumen",
        _endpoint_resumen(usuario_actual, gestor),
        methods=["GET"],
    )
    router.add_api_route("/notificaciones", _endpoint_listar(usuario_actual, gestor), methods=["GET"])
    router.add_api_route("/notificaciones/leer-todas", _endpoint_leer_todas(usuario_actual, gestor), methods=["POST"])
    router.add_api_route("/notificaciones/{notificacion_id}/leer", _endpoint_leer_una(usuario_actual, gestor), methods=["POST"])
    router.add_api_route("/notificaciones", _endpoint_eliminar_todas(usuario_actual, gestor), methods=["DELETE"])
    router.add_api_route("/notificaciones/{notificacion_id}", _endpoint_eliminar_una(usuario_actual, gestor), methods=["DELETE"])


def _registrar_rutas_historial(router, usuario_actual, gestor) -> None:
    router.add_api_route("/me/actividades", _endpoint_listar_actividades(usuario_actual, gestor), methods=["GET"])
    router.add_api_route("/me/actividades", _endpoint_eliminar_actividades(usuario_actual, gestor), methods=["DELETE"])


def _endpoint_registrar_push(usuario_actual, gestor):
    def registrar_push_token(body: PushTokenBody, usuario: dict = Depends(usuario_actual)):
        gestor.registrar_push_token(body, usuario)
        return {"ok": True}
    return registrar_push_token


def _endpoint_baja_push(usuario_actual, gestor):
    def dar_de_baja_push_token(body: PushTokenBajaBody, usuario: dict = Depends(usuario_actual)):
        gestor.dar_de_baja_push_token(body, usuario)
        return {"ok": True}
    return dar_de_baja_push_token


def _endpoint_resumen(usuario_actual, gestor):
    def obtener_resumen_notificaciones(usuario: dict = Depends(usuario_actual)):
        return gestor.obtener_resumen_notificaciones(usuario)
    return obtener_resumen_notificaciones


def _endpoint_listar(usuario_actual, gestor):
    def listar_notificaciones(
        solo_no_leidas: bool = False,
        cursor: str | None = Query(default=None, max_length=512),
        limite: int = Query(default=200, ge=1, le=200),
        usuario: dict = Depends(usuario_actual),
    ):
        try:
            return gestor.listar_notificaciones(
                usuario, solo_no_leidas, cursor, limite,
            )
        except ErrorCursorNotificaciones as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    return listar_notificaciones


def _endpoint_leer_todas(usuario_actual, gestor):
    def marcar_todas_notificaciones_leidas(usuario: dict = Depends(usuario_actual)):
        return gestor.marcar_todas_leidas(usuario)
    return marcar_todas_notificaciones_leidas


def _endpoint_leer_una(usuario_actual, gestor):
    def marcar_notificacion_leida(
        notificacion_id: str, usuario: dict = Depends(usuario_actual)
    ):
        if not gestor.marcar_leida(notificacion_id, usuario):
            raise HTTPException(status_code=404, detail="Notificación no encontrada.")
        return {"ok": True}
    return marcar_notificacion_leida


def _endpoint_eliminar_todas(usuario_actual, gestor):
    def eliminar_todas_notificaciones(usuario: dict = Depends(usuario_actual)):
        return gestor.eliminar_todas(usuario)
    return eliminar_todas_notificaciones


def _endpoint_eliminar_una(usuario_actual, gestor):
    def eliminar_notificacion(
        notificacion_id: str, usuario: dict = Depends(usuario_actual)
    ):
        if not gestor.eliminar_una(notificacion_id, usuario):
            raise HTTPException(status_code=404, detail="Notificación no encontrada.")
        return {"ok": True}
    return eliminar_notificacion


def _endpoint_listar_actividades(usuario_actual, gestor):
    def listar_actividades_personales(
        limite: int = Query(default=100, ge=1, le=200),
        usuario: dict = Depends(usuario_actual),
    ):
        return gestor.listar_actividades(limite, usuario)
    return listar_actividades_personales


def _endpoint_eliminar_actividades(usuario_actual, gestor):
    def eliminar_actividades_personales(usuario: dict = Depends(usuario_actual)):
        return gestor.eliminar_actividades(usuario)
    return eliminar_actividades_personales
