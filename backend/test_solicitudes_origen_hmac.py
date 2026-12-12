# Archivo: backend/test_solicitudes_origen_hmac.py
"""Pruebas de correlación HTTP por huella HMAC, sin persistir IP en claro."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.observabilidad import solicitudes_recientes as telemetria


def test_correlacion_filtra_por_hmac_y_ventana_sin_guardar_ip(monkeypatch) -> None:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE solicitudes_http_recientes (
            id TEXT PRIMARY KEY, request_id TEXT NOT NULL, metodo TEXT NOT NULL,
            ruta TEXT NOT NULL, estado_http INTEGER NOT NULL, duracion_ms REAL NOT NULL,
            creado TEXT NOT NULL
        );
        CREATE TABLE solicitudes_http_origenes (
            request_id TEXT NOT NULL, creado TEXT NOT NULL, origen_hmac TEXT NOT NULL,
            PRIMARY KEY (request_id, creado)
        );
        CREATE INDEX idx_solicitudes_http_origenes_hash_fecha
            ON solicitudes_http_origenes (origen_hmac, creado DESC);
        """
    )

    @contextmanager
    def abrir():
        yield con

    monkeypatch.setattr(telemetria, "conexion", abrir)
    ip_no_persistir = "203.0.113.55"
    origen = "a1b2c3d4e5f67890"
    registros = [
        {
            "request_id": "req-a",
            "method": "POST",
            "path": "/mobile/auth/login",
            "status_code": 401,
            "duration_ms": 19,
            "created_at": "2026-12-02T10:00:00+00:00",
            "origen_hmac": origen,
            "ip_cliente": ip_no_persistir,
        },
        {
            "request_id": "req-b",
            "method": "GET",
            "path": "/mobile/viajes",
            "status_code": 200,
            "duration_ms": 25,
            "created_at": "2026-12-01T10:00:00+00:00",
            "origen_hmac": "0" * 16,
        },
        {
            "request_id": "req-c",
            "method": "GET",
            "path": "/mobile/perfil",
            "status_code": 200,
            "duration_ms": 28,
            "created_at": "2026-12-02T11:00:00+00:00",
        },
    ]
    elementos = [telemetria._normalizar_solicitud(registro) for registro in registros]
    telemetria._persistir_lote([elemento for elemento in elementos if elemento])

    filas, total = telemetria.listar_solicitudes(
        origen_hmac=origen,
        fecha_desde="2026-12-02",
        fecha_hasta="2026-12-02",
    )
    assert total == 1
    assert filas[0]["request_id"] == "req-a"
    assert filas[0]["origen_hmac"] == origen

    filas_anteriores, total_anteriores = telemetria.listar_solicitudes(
        origen_hmac=origen,
        fecha_desde="2026-12-01",
        fecha_hasta="2026-12-01",
    )
    assert total_anteriores == 0
    contenido = repr([
        tuple(fila)
        for fila in con.execute("SELECT * FROM solicitudes_http_origenes").fetchall()
    ])
    assert ip_no_persistir not in contenido
    assert origen in contenido
    con.close()


def test_normalizador_descarta_hmac_malformado() -> None:
    elemento = telemetria._normalizar_solicitud({
        "request_id": "req-invalid",
        "method": "GET",
        "path": "/mobile/perfil",
        "status_code": 200,
        "duration_ms": 8,
        "created_at": "2026-12-02T10:00:00+00:00",
        "origen_hmac": "../../203.0.113.55",
    })
    assert elemento is not None
    assert elemento["origen_hmac"] is None
