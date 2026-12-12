# Archivo: backend/modulos/soporte/rutas/tickets.py
"""Adaptadores HTTP de creación y gestión de solicitudes de soporte."""
from __future__ import annotations

from typing import Literal

from fastapi import Header, HTTPException, Query, Request

from modulos.soporte.base import TicketActualizacion, TicketNuevo, _limitar_envios, router
from modulos.soporte.casos_uso.tickets import ErrorTicket, GestorTickets

gestor = GestorTickets()


def _ejecutar(operacion, *argumentos):
    try:
        return operacion(*argumentos)
    except ErrorTicket as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


@router.post("/mobile/soporte/tickets", status_code=201, summary="Crear ticket de soporte desde la app o la web")
def crear_ticket(
    body: TicketNuevo,
    request: Request,
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> dict:
    usuario_id = _ejecutar(gestor.autenticar_movil, authorization)
    _limitar_envios(request)
    return _ejecutar(gestor.crear_autenticado, body, usuario_id)


@router.get("/mobile/soporte/mis-tickets", summary="Consultar el seguimiento de mis reclamos y mejoras")
def listar_mis_tickets(
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> dict:
    return _ejecutar(gestor.listar_propios, authorization)


@router.get("/mobile/soporte/tickets/admin", summary="Listar reclamos y solicitudes del equipo")
def listar_tickets(
    estado: Literal[
        "todos", "abiertos", "nuevo", "en_revision", "en_progreso", "resuelto", "no_resuelto",
        "aprobada", "rechazada", "en_desarrollo", "implementada", "cerrado",
    ] = "todos",
    q: str = Query(default="", max_length=160),
    x_support_admin_token: str | None = Header(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> dict:
    return _ejecutar(gestor.listar, estado, q, limit, offset, x_support_admin_token)


@router.patch(
    "/mobile/soporte/tickets/admin/{ticket_id}",
    summary="Actualizar estado, prioridad y notas de un reclamo",
)
def actualizar_ticket(
    ticket_id: str,
    body: TicketActualizacion,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    return _ejecutar(gestor.actualizar, ticket_id, body, x_support_admin_token)
