# Archivo: backend/modulos/identidad/normalizacion.py
"""Normalización de datos personales compartida por los casos de uso de Identidad."""
from __future__ import annotations

import re
import unicodedata


def clave_nombre_legal(nombre: str | None) -> tuple[str, ...]:
    """Normaliza acentos y orden de los componentes de un nombre legal."""
    if not nombre:
        return ()
    normalizado = unicodedata.normalize("NFKD", nombre).encode("ascii", "ignore").decode("ascii").upper()
    return tuple(sorted(re.findall(r"[A-Z0-9]+", normalizado)))
