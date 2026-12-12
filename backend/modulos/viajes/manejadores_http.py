# Archivo: backend/modulos/viajes/manejadores_http.py
"""Adaptadores HTTP para traducir errores de dominio en respuestas FastAPI."""
from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from modulos.identidad.api import ErrorAccesoIdentidad
from modulos.viajes.errores import ErrorReglaViaje

_CODIGOS_HTTP = {
    "no_encontrado": 404,
    "sin_permiso": 403,
    "dato_invalido": 422,
}


def _traducir_regla_viaje(request: Request, error: ErrorReglaViaje) -> JSONResponse:
    estado = _CODIGOS_HTTP.get(error.codigo, 422)
    return JSONResponse(status_code=estado, content={"detail": error.mensaje})


def _traducir_acceso_identidad(
    request: Request, error: ErrorAccesoIdentidad
) -> JSONResponse:
    return JSONResponse(status_code=403, content={"detail": error.mensaje})


def registrar_manejadores_dominio(app: FastAPI) -> None:
    """Registra la traducción en el composition root, no en las reglas de negocio."""
    app.add_exception_handler(ErrorReglaViaje, _traducir_regla_viaje)
    app.add_exception_handler(ErrorAccesoIdentidad, _traducir_acceso_identidad)
