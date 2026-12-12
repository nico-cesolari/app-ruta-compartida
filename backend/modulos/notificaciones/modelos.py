# Archivo: backend/modulos/notificaciones/modelos.py
"""Modelos de solicitud para tokens push."""
from typing import Literal

from pydantic import BaseModel, Field

class PushTokenBody(BaseModel):
    token: str = Field(min_length=10, max_length=200, pattern=r"^(?:Expo|Exponent)PushToken\[[^\]]+\]$")
    plataforma: Literal["ios", "android"] | None = None


class PushTokenBajaBody(BaseModel):
    token: str = Field(min_length=10, max_length=200)

