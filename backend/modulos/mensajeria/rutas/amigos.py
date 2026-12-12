# Archivo: backend/modulos/mensajeria/rutas/amigos.py
"""Adaptadores HTTP para conversaciones directas entre amistades."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from modulos.mensajeria.adaptadores_http import ejecutar, ejecutar_async
from modulos.mensajeria.casos_uso.adjuntos import GestorAdjuntosChat
from modulos.mensajeria.casos_uso.conversaciones import GestorConversaciones
from modulos.mensajeria.casos_uso.mensajes import GestorMensajes
from modulos.mensajeria.modelos import EditarMensajeBody, MensajeBody, ReaccionMensajeBody, ReporteAdjuntoBody


def _endpoint_listar_conversaciones(usuario_actual: Callable[..., Any], gestor: GestorConversaciones):
    def listar_conversaciones_amigos_http(usuario: dict = Depends(usuario_actual)):
        return gestor.listar_conversaciones("amigo", usuario)
    return listar_conversaciones_amigos_http


def _endpoint_listar_mensajes(usuario_actual: Callable[..., Any], gestor: GestorConversaciones):
    async def listar_mensajes_amigos_http(
        conversacion_id: str,
        before: str | None = Query(default=None, max_length=128),
        around: str | None = Query(default=None, max_length=128),
        limit: int = Query(default=50, ge=1, le=500),
        usuario: dict = Depends(usuario_actual),
    ):
        return await ejecutar_async(gestor.listar_mensajes, "amigo", conversacion_id, before, limit, usuario, around)
    return listar_mensajes_amigos_http


def _endpoint_marcar_mensajes_leidos(
    usuario_actual: Callable[..., Any], gestor: GestorConversaciones,
):
    async def marcar_mensajes_amigos_leidos_http(
        conversacion_id: str, usuario: dict = Depends(usuario_actual),
    ):
        return await ejecutar_async(
            gestor.marcar_mensajes_como_leidos, "amigo", conversacion_id, usuario,
        )
    return marcar_mensajes_amigos_leidos_http


def _endpoint_eliminar_conversacion(
    usuario_actual: Callable[..., Any], gestor: GestorConversaciones,
):
    def eliminar_conversacion_http(
        conversacion_id: str, usuario: dict = Depends(usuario_actual),
    ):
        return ejecutar(gestor.eliminar_conversacion, "amigo", conversacion_id, usuario)
    return eliminar_conversacion_http


def _endpoint_eliminar_mensaje(
    usuario_actual: Callable[..., Any], gestor: GestorConversaciones,
):
    def eliminar_mensaje_http(
        conversacion_id: str, mensaje_id: str,
        usuario: dict = Depends(usuario_actual),
    ):
        return ejecutar(
            gestor.eliminar_mensaje, "amigo", conversacion_id, mensaje_id, usuario,
        )
    return eliminar_mensaje_http


def _endpoint_reportar(usuario_actual: Callable[..., Any], gestor: GestorConversaciones, gestor_adjuntos: GestorAdjuntosChat):
    def reportar_adjunto_amigos_http(
        conversacion_id: str, mensaje_id: str, body: ReporteAdjuntoBody,
        usuario: dict = Depends(usuario_actual),
    ):
        ejecutar(gestor.validar_amistad_para_reporte, conversacion_id, usuario)
        return gestor_adjuntos.registrar_reporte(conversacion_id, mensaje_id, usuario, "amigo", body.motivo)
    return reportar_adjunto_amigos_http


def _endpoint_adjuntos(usuario_actual: Callable[..., Any], gestor_adjuntos: GestorAdjuntosChat):
    async def enviar_adjuntos_chat_amigos_http(
        conversacion_id: str, archivos: list[UploadFile] = File(...),
        pie: str = Form(default=""), usuario: dict = Depends(usuario_actual),
    ):
        mensajes = await gestor_adjuntos.guardar(conversacion_id, usuario, archivos, pie, True)
        return {"mensajes": mensajes}
    return enviar_adjuntos_chat_amigos_http


def _endpoint_enviar_mensaje(usuario_actual: Callable[..., Any], gestor: GestorMensajes):
    async def enviar_mensaje_amigos_http(
        conversacion_id: str, body: MensajeBody, usuario: dict = Depends(usuario_actual)
    ):
        return await ejecutar_async(gestor.enviar, "amigo", conversacion_id, body, usuario)
    return enviar_mensaje_amigos_http


def _endpoint_editar_mensaje(usuario_actual: Callable[..., Any], gestor: GestorMensajes):
    async def editar_mensaje_amigos_http(
        conversacion_id: str, mensaje_id: str, body: EditarMensajeBody,
        usuario: dict = Depends(usuario_actual),
    ):
        return await ejecutar_async(
            gestor.editar, "amigo", conversacion_id, mensaje_id, body, usuario,
        )
    return editar_mensaje_amigos_http


def _endpoint_reaccion_mensaje(usuario_actual: Callable[..., Any], gestor: GestorMensajes):
    async def reaccionar_mensaje_amigos_http(
        conversacion_id: str, mensaje_id: str, body: ReaccionMensajeBody,
        usuario: dict = Depends(usuario_actual),
    ):
        return await ejecutar_async(
            gestor.reaccionar, "amigo", conversacion_id, mensaje_id, body, usuario,
        )
    return reaccionar_mensaje_amigos_http


def _endpoint_conversacion_mensaje(usuario_actual: Callable[..., Any], gestor: GestorMensajes):
    def conversacion_amigo_de_mensaje_http(
        mensaje_id: str, usuario: dict = Depends(usuario_actual)
    ):
        return ejecutar(gestor.obtener_conversacion, "amigo", mensaje_id, usuario)
    return conversacion_amigo_de_mensaje_http


def _rutas(usuario_actual: Callable[..., Any], gestor: GestorMensajes, gestor_conversaciones: GestorConversaciones, gestor_adjuntos: GestorAdjuntosChat):
    return [
        ("/amigos/conversaciones", _endpoint_listar_conversaciones(usuario_actual, gestor_conversaciones), ["GET"], "listar_conversaciones_amigos", None),
        ("/amigos/conversaciones/{conversacion_id}/mensajes", _endpoint_listar_mensajes(usuario_actual, gestor_conversaciones), ["GET"], "listar_mensajes_amigos", None),
        ("/amigos/conversaciones/{conversacion_id}/leer", _endpoint_marcar_mensajes_leidos(usuario_actual, gestor_conversaciones), ["POST"], "marcar_mensajes_amigos_leidos", None),
        ("/amigos/conversaciones/{conversacion_id}", _endpoint_eliminar_conversacion(usuario_actual, gestor_conversaciones), ["DELETE"], "eliminar_conversacion_amigo", None),
        ("/amigos/conversaciones/{conversacion_id}/mensajes/{mensaje_id}", _endpoint_eliminar_mensaje(usuario_actual, gestor_conversaciones), ["DELETE"], "eliminar_mensaje_amigo", None),
        ("/amigos/conversaciones/{conversacion_id}/mensajes/{mensaje_id}", _endpoint_editar_mensaje(usuario_actual, gestor), ["PATCH"], "editar_mensaje_amigo", None),
        ("/amigos/conversaciones/{conversacion_id}/mensajes/{mensaje_id}/reacciones", _endpoint_reaccion_mensaje(usuario_actual, gestor), ["POST"], "reaccionar_mensaje_amigo", None),
        ("/amigos/conversaciones/{conversacion_id}/mensajes/{mensaje_id}/reportar", _endpoint_reportar(usuario_actual, gestor_conversaciones, gestor_adjuntos), ["POST"], "reportar_adjunto_amigos", 201),
        ("/amigos/conversaciones/{conversacion_id}/adjuntos", _endpoint_adjuntos(usuario_actual, gestor_adjuntos), ["POST"], "enviar_adjuntos_chat_amigos", 201),
        ("/amigos/conversaciones/{conversacion_id}/mensajes", _endpoint_enviar_mensaje(usuario_actual, gestor), ["POST"], "enviar_mensaje_amigos", 201),
        ("/amigos/mensajes/{mensaje_id}/conversacion", _endpoint_conversacion_mensaje(usuario_actual, gestor), ["GET"], "conversacion_amigo_de_mensaje", None),
    ]


def crear_router(
    usuario_actual: Callable[..., Any], gestor_mensajes: GestorMensajes | None = None,
    gestor_conversaciones: GestorConversaciones | None = None,
    gestor_adjuntos: GestorAdjuntosChat | None = None,
) -> APIRouter:
    router = APIRouter(tags=["viajes compartidos"])
    mensajes = gestor_mensajes or GestorMensajes()
    conversaciones = gestor_conversaciones or GestorConversaciones()
    adjuntos = gestor_adjuntos or GestorAdjuntosChat()
    for path, endpoint, methods, nombre, status in _rutas(usuario_actual, mensajes, conversaciones, adjuntos):
        router.add_api_route(path, endpoint, methods=methods, name=nombre, status_code=status)
    return router
