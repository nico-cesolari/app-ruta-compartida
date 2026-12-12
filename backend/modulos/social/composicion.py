# Archivo: backend/modulos/social/composicion.py
"""Composition root de las capacidades HTTP de Social."""
from __future__ import annotations

from fastapi import APIRouter

from modulos.social.rutas.router import crear_router as crear_router_social
from modulos.social.rutas.perfiles_publicos import crear_router as crear_router_perfiles_publicos
from modulos.social.rutas.bloqueos import crear_router as crear_router_bloqueos


def crear_router(usuario_actual) -> APIRouter:
    router = APIRouter()
    router.include_router(crear_router_social(usuario_actual))
    router.include_router(crear_router_perfiles_publicos(usuario_actual))
    router.include_router(crear_router_bloqueos(usuario_actual))
    return router
