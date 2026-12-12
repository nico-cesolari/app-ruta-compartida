# Archivo: backend/modulos/soporte/modelos.py
"""Esquemas de entrada y vocabulario del módulo de soporte.

Este archivo contiene únicamente validación y normalización de datos HTTP.
No conoce la base de datos, FastAPI routers ni la autenticación administrativa.
"""
from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

TipoTicket = Literal["mejora", "reclamo", "problema", "pago", "cuenta", "seguridad", "viaje", "otro"]
EstadoTicket = Literal[
    "nuevo", "en_revision", "en_progreso", "resuelto", "no_resuelto", "cerrado",
    "aprobada", "rechazada", "en_desarrollo", "implementada",
]
PrioridadTicket = Literal["baja", "normal", "alta", "urgente"]

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


class AdminLoginBody(BaseModel):
    usuario: str = Field(min_length=1, max_length=80)
    contrasena: str = Field(min_length=1, max_length=256)
    codigo_mfa: str | None = Field(default=None, min_length=6, max_length=6, pattern="[0-9]{6}")


class TicketNuevo(BaseModel):
    nombre: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=254)
    tipo: TipoTicket
    asunto: str = Field(min_length=4, max_length=120)
    descripcion: str = Field(min_length=10, max_length=5000)
    origen: Literal["web", "mobile"] = "mobile"

    @field_validator("nombre", "asunto", "descripcion", mode="before")
    @classmethod
    def recortar_texto(cls, valor):
        return valor.strip() if isinstance(valor, str) else valor

    @field_validator("email", mode="before")
    @classmethod
    def normalizar_correo(cls, valor):
        return valor.strip().lower() if isinstance(valor, str) else valor

    @field_validator("email")
    @classmethod
    def correo_valido(cls, valor: str) -> str:
        if not _EMAIL_RE.fullmatch(valor):
            raise ValueError("Ingresá un correo electrónico válido.")
        return valor


class TicketActualizacion(BaseModel):
    estado: EstadoTicket | None = None
    prioridad: PrioridadTicket | None = None
    notas_internas: str | None = Field(default=None, max_length=4000)
    respuesta_usuario: str | None = Field(default=None, max_length=2000)
    motivo_estado: str | None = Field(default=None, max_length=1000)

    @field_validator("respuesta_usuario", "motivo_estado", mode="before")
    @classmethod
    def recortar_respuesta_publica(cls, valor):
        return valor.strip() if isinstance(valor, str) else valor

    @field_validator("notas_internas", mode="before")
    @classmethod
    def recortar_notas(cls, valor):
        if valor is None:
            return ""
        return valor.strip() if isinstance(valor, str) else valor


class ReporteActualizacion(BaseModel):
    estado: Literal["pendiente", "revisado", "accion_tomada"]
    nota_interna: str = Field(default="", max_length=4000)

    @field_validator("nota_interna", mode="before")
    @classmethod
    def recortar_nota_reporte(cls, valor):
        return valor.strip() if isinstance(valor, str) else valor


class ModeracionEvento(BaseModel):
    estado: Literal["aprobado", "rechazado"]
