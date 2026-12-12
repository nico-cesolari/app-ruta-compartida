# Archivo: backend/modulos/historial/rutas/router.py
"""Adaptador HTTP para la limpieza agregada del historial personal."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from modulos.historial.casos_uso.limpiar import limpiar_historial


def crear_router(usuario_actual) -> APIRouter:
    """Expone el caso de uso transversal con la sesión autenticada."""
    router = APIRouter(tags=["historial"])

    @router.post("/me/limpiar-historial")
    def limpiar_historial_personal(usuario: dict = Depends(usuario_actual)):
        return limpiar_historial(usuario)

    return router
