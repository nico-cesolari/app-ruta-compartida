# Archivo: backend/modulos/mochileros/rutas/router.py
"""Endpoints autenticados de Mochileros."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from modulos.mochileros.casos_uso.gestor import ErrorMochileros, GestorMochileros


class PerfilMochileroBody(BaseModel):
    """Preferencias editables del perfil viajero."""

    estilo: Literal["aventura", "tranquilo", "cultural", "naturaleza", "equilibrado"] = "equilibrado"
    descripcion: str = Field(default="", max_length=240)
    visibilidad: Literal["privado", "amigos", "publico"] = "amigos"
    activo: bool | None = None
    mostrar_insignia: bool | None = None
    mostrar_destinos_visitados: bool | None = None


class UbicacionMochileroBody(BaseModel):
    """Lectura de ubicación tomada mientras la app está en primer plano."""

    latitud: float = Field(ge=-90, le=90)
    longitud: float = Field(ge=-180, le=180)
    precision_m: float = Field(gt=0, le=1000)


def _ejecutar(operacion: Callable[..., Any], *args: Any) -> Any:
    try:
        return operacion(*args)
    except ErrorMochileros as error:
        raise HTTPException(status_code=error.estado_http, detail=error.mensaje) from error


def crear_router(usuario_actual: Callable[..., Any]) -> APIRouter:
    """Crea las rutas usando la dependencia de identidad de la aplicación."""
    gestor = GestorMochileros()
    router = APIRouter(prefix="/mochileros", tags=["mochileros"])

    @router.get("/estado", name="obtener_estado_mochileros")
    def obtener_estado(usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.obtener_estado, usuario)

    @router.put("/perfil", name="actualizar_perfil_mochilero")
    def actualizar_perfil(body: PerfilMochileroBody, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.actualizar_perfil, body.dict(), usuario)

    @router.post("/destinos/{destino_id}/seguimiento/iniciar", name="iniciar_seguimiento_destino")
    def iniciar_seguimiento(destino_id: str, body: UbicacionMochileroBody, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.iniciar_visita, destino_id, body.dict(), usuario)

    @router.post("/destinos/{destino_id}/seguimiento/pulso", name="registrar_pulso_destino")
    def registrar_pulso(destino_id: str, body: UbicacionMochileroBody, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.registrar_pulso, destino_id, body.dict(), usuario)

    @router.delete("/destinos/{destino_id}/seguimiento", name="cancelar_seguimiento_destino")
    def cancelar_seguimiento(destino_id: str, usuario: dict = Depends(usuario_actual)):
        return _ejecutar(gestor.cancelar_visita, destino_id, usuario)

    return router
