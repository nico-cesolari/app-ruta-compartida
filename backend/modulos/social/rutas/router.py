# Archivo: backend/modulos/social/rutas/router.py
"""Fachada de composición compatible para amistades e invitaciones."""
from __future__ import annotations

from fastapi import APIRouter

from modulos.social.rutas.amistades import crear_router as crear_router_amistades
from modulos.social.rutas.invitaciones import crear_router as crear_router_invitaciones


def _routers():
    return crear_router_amistades, crear_router_invitaciones


def crear_router(usuario_actual) -> APIRouter:
    router = APIRouter()
    for crear_subrouter in _routers():
        router.include_router(crear_subrouter(usuario_actual))
    return router
