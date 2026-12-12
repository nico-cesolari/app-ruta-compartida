# Archivo: backend/compartido/secretos.py
"""Acceso centralizado a secretos compartidos entre módulos.

Los módulos consumidores no necesitan importar la configuración privada de
Identidad para resolver claves de propósito o compatibilidad histórica.
"""
from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()


def obtener_secreto(nombre: str, *, fallback: str | None = None) -> str:
    """Devuelve una clave por propósito y, si se autoriza, su alternativa legado."""
    valor = (os.getenv(nombre) or "").strip()
    if valor:
        return valor
    if fallback:
        return (os.getenv(fallback) or "").strip()
    return ""
