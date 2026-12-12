# Archivo: backend/modulos/mensajeria/composicion.py
"""Facade compatible del composition root de Mensajería."""
from fastapi import APIRouter

from modulos.identidad.api import obtener_usuario_actual
from modulos.mensajeria.rutas.composicion import crear_router

router: APIRouter = crear_router(obtener_usuario_actual)

__all__ = ["crear_router", "router"]
