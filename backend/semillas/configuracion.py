# Archivo: backend/semillas/configuracion.py
"""Configuración común del seed de desarrollo y preparación de la base."""
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

DIRECTORIO_BACKEND = Path(__file__).resolve().parents[1]
try:
    from dotenv import load_dotenv

    load_dotenv(DIRECTORIO_BACKEND / ".env")
except ImportError:  # dotenv no es necesario para sembrar SQLite local.
    pass

ruta_db = Path(os.environ.get("DB_PATH") or (DIRECTORIO_BACKEND / "app.db"))
if not ruta_db.is_absolute():
    ruta_db = DIRECTORIO_BACKEND / ruta_db
os.environ["DB_PATH"] = str(ruta_db.resolve())

ITERACIONES_HASH = 240_000
CONTRASENA_DEMO = os.getenv("DEMO_PASSWORD", "RutaDemo2026!")
AHORA = datetime.now(timezone.utc)
LOCAL_AR = timezone(timedelta(hours=-3))
IMAGEN_DEMO = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9fsAAAAASUVORK5CYII="
)
