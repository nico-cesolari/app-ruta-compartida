# Archivo: backend/modulos/mensajeria/router_websocket.py
"""Facade compatible del router WebSocket del dominio Mensajería."""
from fastapi import APIRouter

from modulos.mensajeria.rutas.websocket import crear_router

router: APIRouter = crear_router()

__all__ = ["crear_router", "router"]
