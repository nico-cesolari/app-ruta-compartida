# Archivo: backend/semillas/fechas.py
"""Conversión de fechas del escenario demo a UTC y a la fecha local argentina."""
from __future__ import annotations

from datetime import datetime, timezone

from .configuracion import LOCAL_AR

def iso(fecha: datetime) -> str:
    return fecha.astimezone(timezone.utc).isoformat()

def fecha_local(fecha: datetime) -> str:
    return fecha.astimezone(LOCAL_AR).date().isoformat()
