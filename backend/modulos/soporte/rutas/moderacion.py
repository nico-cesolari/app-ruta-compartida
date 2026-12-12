# Archivo: backend/modulos/soporte/rutas/moderacion.py
"""Adaptadores HTTP de lectura y revisión administrativa de reportes."""
from __future__ import annotations

from fastapi import Header, HTTPException, Query

from modulos.soporte.base import ReporteActualizacion, router
from modulos.soporte.casos_uso.moderacion import ErrorModeracion, GestorModeracion


def _ejecutar(operacion, *argumentos):
    try:
        return operacion(*argumentos)
    except ErrorModeracion as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


def _endpoint_listar(gestor: GestorModeracion):
    def admin_reportes(
        q: str = Query(default="", max_length=160),
        limit: int = Query(default=200, ge=1, le=500),
        offset: int = Query(default=0, ge=0),
        x_support_admin_token: str | None = Header(default=None),
    ) -> dict:
        return _ejecutar(gestor.listar, q, limit, offset, x_support_admin_token)
    return admin_reportes


def _endpoint_mensajes(gestor: GestorModeracion):
    def admin_mensajes(
        q: str = Query(default="", max_length=160),
        limit: int = Query(default=100, ge=1, le=500),
        offset: int = Query(default=0, ge=0),
        x_support_admin_token: str | None = Header(default=None),
    ) -> dict:
        return _ejecutar(
            gestor.listar_mensajes_admin, q, limit, offset, x_support_admin_token,
        )
    return admin_mensajes


def _endpoint_actualizar(gestor: GestorModeracion):
    def actualizar_revision_reporte(
        reporte_id: str,
        body: ReporteActualizacion,
        x_support_admin_token: str | None = Header(default=None),
    ) -> dict:
        return _ejecutar(gestor.actualizar, reporte_id, body, x_support_admin_token)
    return actualizar_revision_reporte


def crear_rutas_moderacion(gestor: GestorModeracion | None = None) -> None:
    """Conecta los endpoints administrativos con un gestor compartido."""
    destino = gestor or GestorModeracion()
    router.add_api_route(
        "/mobile/soporte/admin/reportes", _endpoint_listar(destino),
        methods=["GET"], summary="Reportes de mensajes para moderación",
    )
    router.add_api_route(
        "/mobile/soporte/admin/reportes/{reporte_id}", _endpoint_actualizar(destino),
        methods=["PATCH"], summary="Actualizar revisión de un reporte",
    )
    router.add_api_route(
        "/mobile/soporte/admin/mensajes", _endpoint_mensajes(destino),
        methods=["GET"], summary="Historial completo de mensajes para seguridad",
    )


crear_rutas_moderacion()
