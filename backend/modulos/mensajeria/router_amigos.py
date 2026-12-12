# Archivo: backend/modulos/mensajeria/router_amigos.py
"""Facade compatible de las rutas de conversaciones entre amistades."""
from fastapi import APIRouter

from modulos.identidad.api import obtener_usuario_actual
from modulos.mensajeria.rutas.amigos import crear_router

router: APIRouter = crear_router(obtener_usuario_actual)

__all__ = ["crear_router", "router"]
