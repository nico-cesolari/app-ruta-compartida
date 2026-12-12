# Archivo: backend/modulos/viajes/rutas/seguimiento.py
"""Composition root de los transportes REST y WebSocket del seguimiento."""
from __future__ import annotations

from fastapi import APIRouter

from modulos.viajes.rutas.seguimiento_http import crear_router as crear_router_http
from modulos.viajes.rutas.seguimiento_websocket import crear_router as crear_router_websocket


def crear_router(usuario_actual) -> APIRouter:
    router = APIRouter()
    router.include_router(crear_router_http(usuario_actual))
    router.include_router(crear_router_websocket())
    return router
