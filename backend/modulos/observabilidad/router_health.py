# Archivo: backend/modulos/observabilidad/router_health.py
"""Endpoints de salud para orquestadores y balanceadores."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from .servicio_health import verificar_base_de_datos


def crear_router() -> APIRouter:
    """Publica liveness y readiness sin requerir autenticación."""
    router = APIRouter(tags=["health"])

    @router.get("/health/live", name="health_liveness")
    def liveness() -> dict[str, str]:
        """Confirma que el proceso de la API puede atender solicitudes."""
        return {"status": "alive"}

    @router.get("/health/ready", name="health_readiness")
    def readiness() -> dict[str, str]:
        """Confirma que la API puede usar su persistencia principal."""
        if not verificar_base_de_datos():
            raise HTTPException(
                status_code=503,
                detail={
                    "code": "dependency_unavailable",
                    "message": "La base de datos no está disponible.",
                },
            )
        return {"status": "ready"}

    return router
