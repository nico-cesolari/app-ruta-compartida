# Archivo: backend/modulos/mensajeria/router_viajes.py
"""Facade compatible de las rutas de conversaciones asociadas a viajes."""
from fastapi import APIRouter

from modulos.identidad.api import obtener_usuario_actual
from modulos.mensajeria.rutas.viajes import crear_router

router: APIRouter = crear_router(obtener_usuario_actual)

__all__ = ["crear_router", "router"]
