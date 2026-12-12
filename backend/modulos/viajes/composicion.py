# Archivo: backend/modulos/viajes/composicion.py
"""Composition root de los routers de dominio de viajes compartidos."""
from __future__ import annotations

from fastapi import APIRouter

from modulos.viajes.rutas.roles import crear_router as crear_router_roles
from modulos.viajes.rutas.eventos import crear_router as crear_router_eventos
from modulos.viajes.rutas.gestion_asientos import crear_router as crear_router_gestion_asientos
from modulos.viajes.rutas.publicacion import crear_router as crear_router_publicacion
from modulos.viajes.rutas.busqueda_viajes import crear_router as crear_router_busqueda_viajes
from modulos.viajes.rutas.seguimiento import crear_router as crear_router_seguimiento
from modulos.viajes.rutas.estado_viaje import crear_router as crear_router_estado_viaje
from modulos.viajes.rutas.detalle import crear_router as crear_router_detalle
from modulos.viajes.rutas.paradas import crear_router as crear_router_paradas
from modulos.viajes.rutas.solicitudes_creacion import crear_router as crear_router_solicitudes_creacion
from modulos.viajes.rutas.solicitudes import crear_router as crear_router_solicitudes
from modulos.viajes.rutas.pasajeros_guardados import crear_router as crear_router_pasajeros_guardados
from modulos.viajes.rutas.calificaciones import crear_router as crear_router_calificaciones
from modulos.viajes.rutas.solicitudes_viaje import crear_router as crear_router_solicitudes_viaje

def _routers():
    return (
        crear_router_roles, crear_router_eventos, crear_router_publicacion,
        crear_router_busqueda_viajes, crear_router_gestion_asientos,
        crear_router_seguimiento, crear_router_estado_viaje,
        crear_router_detalle, crear_router_paradas, crear_router_solicitudes_creacion,
        crear_router_solicitudes, crear_router_pasajeros_guardados,
        crear_router_calificaciones, crear_router_solicitudes_viaje,
    )


def crear_router(usuario_actual) -> APIRouter:
    """Compone routers por responsabilidad sin cambiar las URLs públicas.

    El orden replica la agrupación funcional original. Cada subrouter recibe la
    misma dependencia de identidad y conserva los paths /mobile/* al montarse en
    app.py. Los contratos y la autorización siguen definidos en los handlers.
    """
    router = APIRouter()
    for crear_subrouter in _routers():
        router.include_router(crear_subrouter(usuario_actual))
    return router
