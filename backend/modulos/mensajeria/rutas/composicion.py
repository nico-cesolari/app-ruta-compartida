# Archivo: backend/modulos/mensajeria/rutas/composicion.py
"""Composition root de los canales REST y tiempo real de Mensajería."""
from __future__ import annotations

from fastapi import APIRouter

from modulos.mensajeria.rutas.router import crear_router as crear_router_rest
from modulos.mensajeria.rutas.websocket import crear_router as crear_router_websocket
from modulos.mensajeria.rutas.ubicaciones import crear_router as crear_router_ubicaciones


def crear_router(usuario_actual, gestor_websocket=None) -> APIRouter:
    router = APIRouter()
    router.include_router(crear_router_rest(usuario_actual))
    router.include_router(crear_router_websocket(gestor_websocket=gestor_websocket))
    router.include_router(crear_router_ubicaciones(usuario_actual))
    return router
