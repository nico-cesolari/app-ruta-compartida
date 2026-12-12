# Archivo: backend/modulos/social/modelos.py
"""Modelos de entrada de las amistades e invitaciones."""
from pydantic import BaseModel, Field

class AceptarInvitacionBody(BaseModel):
    codigo: str = Field(min_length=6, max_length=80)
