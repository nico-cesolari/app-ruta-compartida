# Archivo: backend/test_resumen_soporte_modular.py
"""Pruebas de los conteos del resumen administrativo de Soporte."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.soporte import router_resumen, servicio_resumen as servicio


ESQUEMA_RESUMEN = """
CREATE TABLE usuarios (google_id TEXT);
CREATE TABLE viajes (id TEXT, estado TEXT);
CREATE TABLE solicitudes_reserva (id TEXT, estado TEXT);
CREATE TABLE tickets_soporte (id TEXT, estado TEXT);
CREATE TABLE reportes_mensajes (id TEXT);
CREATE TABLE licencias_conducir (usuario_id TEXT, estado TEXT);
CREATE TABLE revisiones_reportes (reporte_id TEXT, estado TEXT);
CREATE TABLE pagos_sena_reintegros (id TEXT, estado TEXT);
CREATE TABLE metodos_pago (id TEXT);
CREATE TABLE paquetes (id TEXT);
CREATE TABLE eventos (id TEXT);
CREATE TABLE actividad_sistema (id TEXT, creado TEXT);
INSERT INTO usuarios VALUES ('u1'), ('u2');
INSERT INTO viajes VALUES ('v1', 'publicado'), ('v2', 'completo'), ('v3', 'cancelado');
INSERT INTO solicitudes_reserva VALUES ('r1', 'pendiente'), ('r2', 'aceptada');
INSERT INTO tickets_soporte VALUES ('t1', 'nuevo'), ('t2', 'resuelto');
INSERT INTO reportes_mensajes VALUES ('m1'), ('m2');
INSERT INTO revisiones_reportes VALUES ('m1', 'revisado');
INSERT INTO licencias_conducir VALUES ('u1', 'pendiente'), ('u1', 'pendiente');
INSERT INTO pagos_sena_reintegros VALUES ('d1', 'pendiente'), ('d2', 'reintegrado');
INSERT INTO metodos_pago VALUES ('p1');
INSERT INTO paquetes VALUES ('p1'), ('p2');
INSERT INTO eventos VALUES ('e1');
INSERT INTO actividad_sistema VALUES ('a1', '2026-11-07T10:00:00+00:00');
INSERT INTO actividad_sistema VALUES ('a2', '2026-11-06T10:00:00+00:00');
"""


def _conexion(monkeypatch):
    con = sqlite3.connect(":memory:")
    _crear_esquema(con)
    _inyectar_servicio(monkeypatch, con)
    return con


def _crear_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_RESUMEN)


def _inyectar_servicio(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        yield con
    monkeypatch.setattr(servicio, "conexion", abrir)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})
    monkeypatch.setattr(servicio, "_inicio_del_dia", lambda: "2026-11-07T00:00:00+00:00")


def test_resumen_calcula_metricas_de_todos_los_dominios(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resumen = servicio.obtener_resumen("token-admin")

    assert resumen["usuarios"] == 2
    assert resumen["viajes"] == 3 and resumen["viajes_activos"] == 2
    assert resumen["reservas"] == 2 and resumen["reservas_pendientes"] == 1
    assert resumen["reclamos_abiertos"] == 1 and resumen["reclamos_total"] == 2
    assert resumen["reportes_chat"] == 2 and resumen["reportes_mensajes_pendientes"] == 1
    assert resumen["licencias_pendientes"] == 2
    assert resumen["conductores_esperando_verificacion"] == 1
    assert resumen["reintegros_sena_pendientes"] == 1
    assert resumen["metodos_pago"] == 1 and resumen["paquetes"] == 2
    assert resumen["eventos"] == 1 and resumen["acciones_hoy"] == 1
    con.close()


def test_router_resumen_conserva_path_y_nombre_de_operacion() -> None:
    rutas = {
        (ruta.path, metodo, ruta.name)
        for ruta in router_resumen.router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert (
        "/mobile/soporte/admin/overview", "GET", "admin_overview"
    ) in rutas
