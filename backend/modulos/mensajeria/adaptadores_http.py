# Archivo: backend/modulos/mensajeria/adaptadores_http.py
"""Traducción común de errores de aplicación a respuestas HTTP."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import HTTPException

from modulos.mensajeria.errores import ErrorMensaje


def ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorMensaje as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


async def ejecutar_async(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return await operacion(*argumentos)
    except ErrorMensaje as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error
