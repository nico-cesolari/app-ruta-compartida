# Archivo: backend/test_actividad_soporte_modular.py
"""Pruebas de las consultas de actividad y notificaciones administrativas."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.soporte import router_actividad, servicio_actividad_panel as servicio


ESQUEMA_ACTIVIDAD_PANEL = """
CREATE TABLE usuarios (google_id TEXT, nombre TEXT, email TEXT, email_hash TEXT);
CREATE TABLE actividades_usuario (
    id TEXT, creado TEXT, usuario_id TEXT, tipo TEXT, detalle TEXT, referencia_id TEXT
);
CREATE TABLE actividad_sistema (
    id TEXT, creado TEXT, usuario_id TEXT, metodo TEXT, ruta TEXT,
    accion TEXT, estado_http INTEGER
);
CREATE TABLE notificaciones (
    id TEXT, usuario_id TEXT, tipo TEXT, titulo TEXT, cuerpo TEXT,
    referencia_tipo TEXT, referencia_id TEXT, leida INTEGER, creado TEXT
);
INSERT INTO usuarios (google_id, nombre, email) VALUES ('u1', 'Ana Pérez', 'ana@example.com');
INSERT INTO actividades_usuario VALUES (
    'a1', '2026-11-01', 'u1', 'viaje_publicado', 'Publicó un viaje', 'v1'
);
INSERT INTO actividad_sistema VALUES (
    'a2', '2026-11-02', 'u1', 'POST', '/mobile/soporte/tickets',
    'Creó un reclamo', 201
);
INSERT INTO notificaciones VALUES (
    'n1', 'u1', 'mensaje', 'Nuevo mensaje', 'Tenés un mensaje nuevo',
    'mensaje', 'm1', 0, '2026-11-03'
);
"""


def _conexion(monkeypatch):
    con = sqlite3.connect(":memory:")
    _crear_esquema(con)
    _inyectar_servicio(monkeypatch, con)
    return con


def _crear_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_ACTIVIDAD_PANEL)


def _inyectar_servicio(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        yield con
    monkeypatch.setattr(servicio, "conexion", abrir)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})


def test_historial_une_actividad_app_y_auditoria_api(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.listar_actividad("", 50, 0, "token-admin")

    assert resultado["total"] == 2
    assert {fila["fuente"] for fila in resultado["items"]} == {
        "actividad_app", "auditoria_api"
    }
    assert resultado["items"][0]["accion"] == "Creó un reclamo"
    con.close()


def test_historial_filtra_y_pagina_sin_perder_total(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.listar_actividad("Ana", 1, 0, "token-admin")

    assert resultado["total"] == 2
    assert len(resultado["items"]) == 1
    assert resultado["limit"] == 1 and resultado["offset"] == 0
    con.close()


def test_listar_notificaciones_filtra_titulo_y_presenta_usuario(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.listar_notificaciones("mensaje", 20, 0, "token-admin")

    assert resultado["total"] == 1
    assert resultado["items"][0]["id"] == "n1"
    assert resultado["items"][0]["usuario"] == "Ana Pérez"
    assert resultado["items"][0]["leida"] == 0
    con.close()


def test_router_conserva_paths_y_nombres_de_operacion() -> None:
    rutas = {
        (ruta.path, metodo, ruta.name)
        for ruta in router_actividad.router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert (
        "/mobile/soporte/admin/actividad", "GET", "admin_actividad"
    ) in rutas
    assert (
        "/mobile/soporte/admin/notificaciones", "GET", "admin_notificaciones"
    ) in rutas
