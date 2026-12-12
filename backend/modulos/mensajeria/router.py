# Archivo: backend/modulos/mensajeria/router.py
"""Facade compatible del router REST del dominio Mensajería."""
from fastapi import APIRouter

from modulos.identidad.api import obtener_usuario_actual
from modulos.mensajeria.rutas.router import crear_router

router: APIRouter = crear_router(obtener_usuario_actual)

__all__ = ["crear_router", "router"]
