# Archivo: backend/modulos/social/adaptadores_http.py
"""Traducción de errores de casos de uso Social a respuestas HTTP."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import HTTPException

from modulos.social.casos_uso.amistades import ErrorSocial


def ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorSocial as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error
