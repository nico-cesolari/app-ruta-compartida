# Archivo: backend/modulos/viajes/rutas/reservas.py
"""Fachada de compatibilidad para las rutas de reservas y detalle de viaje."""
from fastapi import APIRouter

from modulos.viajes.rutas.detalle import crear_router as crear_router_detalle
from modulos.viajes.rutas.paradas import crear_router as crear_router_paradas
from modulos.viajes.rutas.solicitudes_creacion import crear_router as crear_router_solicitudes_creacion
from modulos.viajes.rutas.solicitudes_gestion import crear_router as crear_router_solicitudes_gestion


def crear_router(usuario_actual) -> APIRouter:
    router = APIRouter()
    for crear_subrouter in (
        crear_router_detalle,
        crear_router_paradas,
        crear_router_solicitudes_creacion,
        crear_router_solicitudes_gestion,
    ):
        router.include_router(crear_subrouter(usuario_actual))
    return router
