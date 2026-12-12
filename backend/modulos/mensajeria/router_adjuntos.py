# Archivo: backend/modulos/mensajeria/router_adjuntos.py
"""Facade compatible para servir adjuntos privados firmados."""
from fastapi import APIRouter

from modulos.mensajeria.rutas.adjuntos import crear_router

router: APIRouter = crear_router()

__all__ = ["crear_router", "router"]
