# Archivo: backend/modulos/mensajeria/modelos.py
"""Esquemas de entrada propios del módulo Mensajería."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class MensajeBody(BaseModel):
    contenido: str = Field(min_length=1, max_length=4000)
    client_id: str | None = Field(default=None, min_length=1, max_length=100)


class EditarMensajeBody(BaseModel):
    contenido: str = Field(min_length=1, max_length=4000)


class ReaccionMensajeBody(BaseModel):
    emoji: Literal["👍", "❤️", "😂", "😮", "😢", "🙏"]


class ReporteAdjuntoBody(BaseModel):
    motivo: str = Field(default="Contenido inapropiado", min_length=3, max_length=500)
