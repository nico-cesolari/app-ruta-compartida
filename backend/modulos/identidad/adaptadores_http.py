# Archivo: backend/modulos/identidad/adaptadores_http.py
"""Traducción de errores de aplicación de Identidad al protocolo HTTP."""
from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from modulos.identidad.errores import ErrorIdentidad


def traducir_error_identidad(
    request: Request, error: ErrorIdentidad,
) -> JSONResponse:
    """Conserva el código y mensaje públicos sin acoplar el caso de uso a FastAPI."""
    return JSONResponse(
        status_code=error.codigo_http,
        content={"detail": error.mensaje},
    )


def registrar_manejadores_identidad(app: FastAPI) -> None:
    """Registra el adaptador en el composition root de la aplicación."""
    app.add_exception_handler(ErrorIdentidad, traducir_error_identidad)
