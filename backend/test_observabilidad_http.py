# Archivo: backend/test_observabilidad_http.py
"""Pruebas del middleware de correlación y logging HTTP."""
from __future__ import annotations

import asyncio
import json
import logging


from modulos.observabilidad.middleware_request_id import (
    MiddlewareRequestId,
    request_id_actual,
)


def test_middleware_propaga_request_id_y_registra_duracion(caplog):
    """Un ID válido se propaga al response y al log estructurado."""
    recibido = {}

    async def aplicacion(scope, receive, send):
        recibido["contexto"] = request_id_actual()
        await send({
            "type": "http.response.start",
            "status": 204,
            "headers": [],
        })
        await send({"type": "http.response.body", "body": b""})

    mensajes = []

    async def enviar(mensaje):
        mensajes.append(mensaje)

    scope = {
        "type": "http",
        "method": "GET",
        "path": "/health/live",
        "headers": [(b"x-request-id", b"test-request-123")],
    }

    with caplog.at_level(logging.INFO, logger="ruta.http"):
        asyncio.run(MiddlewareRequestId(aplicacion)(scope, None, enviar))

    cabeceras = dict(mensajes[0]["headers"])
    assert recibido["contexto"] == "test-request-123"
    assert cabeceras[b"x-request-id"] == b"test-request-123"
    assert request_id_actual() is None

    registro = json.loads(caplog.records[-1].message)
    assert registro["event"] == "http_request"
    assert registro["request_id"] == "test-request-123"
    assert registro["status_code"] == 204
    assert registro["path"] == "/health/live"


def test_middleware_reemplaza_request_id_invalido():
    """Un valor arbitrario no se refleja en headers ni registros."""
    async def aplicacion(scope, receive, send):
        await send({
            "type": "http.response.start",
            "status": 200,
            "headers": [],
        })
        await send({"type": "http.response.body", "body": b""})

    mensajes = []

    async def enviar(mensaje):
        mensajes.append(mensaje)

    asyncio.run(MiddlewareRequestId(aplicacion)(
        {
            "type": "http",
            "method": "GET",
            "path": "/",
            "headers": [(b"x-request-id", b"malicioso\r\nvalor")],
        },
        None,
        enviar,
    ))

    identificador = dict(mensajes[0]["headers"])[b"x-request-id"].decode()
    assert identificador
    assert identificador != "malicioso\r\nvalor"
    assert len(identificador) == 32
