# Archivo: backend/modulos/mensajeria/rutas/router.py
"""Fachada de composición compatible para las rutas REST de Mensajería."""
from __future__ import annotations

from fastapi import APIRouter

from modulos.mensajeria.rutas.adjuntos import crear_router as crear_router_adjuntos
from modulos.mensajeria.rutas.amigos import crear_router as crear_router_amigos
from modulos.mensajeria.rutas.viajes import crear_router as crear_router_viajes


def _routers():
    return crear_router_viajes, crear_router_amigos, crear_router_adjuntos


def crear_router(usuario_actual) -> APIRouter:
    router = APIRouter()
    for crear_subrouter in _routers():
        router.include_router(crear_subrouter(usuario_actual))
    return router
