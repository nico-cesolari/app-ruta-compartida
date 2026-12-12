# Archivo: backend/modulos/pagos/adaptadores_http.py
"""Adaptación HTTP de errores originados en integraciones de Pagos."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from modulos.pagos.errores import ErrorServicioPago


def traducir_error_servicio_pago(request: Request, error: ErrorServicioPago) -> JSONResponse:
    return JSONResponse(status_code=error.codigo, content={"detail": error.mensaje})


def registrar_manejadores_pagos(app: FastAPI) -> None:
    app.add_exception_handler(ErrorServicioPago, traducir_error_servicio_pago)
