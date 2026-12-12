# Archivo: backend/modulos/mensajeria/modelos_ubicaciones.py
"""Esquemas de entrada para la ubicación compartida."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class UbicacionFijaBody(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    address: str = Field(default="", max_length=500)


class IniciarLiveBody(BaseModel):
    duracion: Literal["15m", "1h", "viaje"] = "viaje"
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class ActualizarLiveBody(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
