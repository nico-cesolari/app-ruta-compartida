# Archivo: backend/test_rango_adjuntos_chat.py
"""Regresiones HTTP de descarga progresiva para adjuntos de audio privados."""
from fastapi import FastAPI
from fastapi.testclient import TestClient

from modulos.mensajeria.rutas import adjuntos as rutas_adjuntos


def _cliente(monkeypatch):
    monkeypatch.setattr(
        rutas_adjuntos.media,
        "leer_objeto_local_firmado",
        lambda _token, _expires, _sig: (b"0123456789", "audio/mp4", "nota.m4a"),
    )
    app = FastAPI()
    app.include_router(rutas_adjuntos.crear_router())
    return TestClient(app)


def test_entrega_rango_parcial_para_reproductores_nativos(monkeypatch):
    cliente = _cliente(monkeypatch)

    respuesta = cliente.get(
        "/media/private/token?expires=2000000000&sig=firma",
        headers={"Range": "bytes=2-5"},
    )

    assert respuesta.status_code == 206
    assert respuesta.content == b"2345"
    assert respuesta.headers["content-type"].startswith("audio/mp4")
    assert respuesta.headers["content-range"] == "bytes 2-5/10"
    assert respuesta.headers["accept-ranges"] == "bytes"
    assert respuesta.headers["content-length"] == "4"


def test_admite_rango_de_sufijo(monkeypatch):
    cliente = _cliente(monkeypatch)

    respuesta = cliente.get(
        "/chat/media/token?expires=2000000000&sig=firma",
        headers={"Range": "bytes=-3"},
    )

    assert respuesta.status_code == 206
    assert respuesta.content == b"789"
    assert respuesta.headers["content-range"] == "bytes 7-9/10"


def test_sin_range_entrega_archivo_completo(monkeypatch):
    cliente = _cliente(monkeypatch)

    respuesta = cliente.get("/media/private/token?expires=2000000000&sig=firma")

    assert respuesta.status_code == 200
    assert respuesta.content == b"0123456789"
    assert respuesta.headers["accept-ranges"] == "bytes"


def test_rango_fuera_del_archivo_devuelve_416(monkeypatch):
    cliente = _cliente(monkeypatch)

    respuesta = cliente.get(
        "/media/private/token?expires=2000000000&sig=firma",
        headers={"Range": "bytes=20-30"},
    )

    assert respuesta.status_code == 416
    assert respuesta.headers["content-range"] == "bytes */10"
