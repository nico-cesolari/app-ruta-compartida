# Archivo: backend/test_health_modular.py
"""Pruebas de disponibilidad y readiness de la API."""
from __future__ import annotations

from contextlib import contextmanager

import pytest
from fastapi import HTTPException

from modulos.observabilidad import servicio_health
from modulos.observabilidad.router_health import crear_router


def test_liveness_no_depende_de_la_base_de_datos():
    router = crear_router()
    ruta = next(r for r in router.routes if r.name == "health_liveness")

    assert ruta.endpoint() == {"status": "alive"}


def test_readiness_confirma_conectividad_de_persistencia(monkeypatch):
    consultas = []

    @contextmanager
    def conexion_falsa():
        class Conexion:
            def execute(self, consulta):
                consultas.append(consulta)
                return self

            def fetchone(self):
                return (1,)

        yield Conexion()

    monkeypatch.setattr(servicio_health, "conexion", conexion_falsa)
    router = crear_router()
    ruta = next(r for r in router.routes if r.name == "health_readiness")

    assert ruta.endpoint() == {"status": "ready"}
    assert consultas == ["SELECT 1"]


def test_readiness_devuelve_503_si_la_base_no_responde(monkeypatch):
    @contextmanager
    def conexion_caida():
        raise OSError("base no disponible")
        yield

    monkeypatch.setattr(servicio_health, "conexion", conexion_caida)
    router = crear_router()
    ruta = next(r for r in router.routes if r.name == "health_readiness")

    with pytest.raises(HTTPException) as error:
        ruta.endpoint()

    assert error.value.status_code == 503
    assert error.value.detail["code"] == "dependency_unavailable"
