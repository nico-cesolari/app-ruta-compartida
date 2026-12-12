# Archivo: backend/test_viajes_reservas_soporte_modular.py
"""Pruebas de consultas administrativas modulares de viajes y reservas."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.soporte import (
    router_viajes, router_reservas,
    servicio_viajes_panel as viajes_service,
    servicio_reservas_panel as reservas_service,
)


ESQUEMA_VIAJES_RESERVAS = """
CREATE TABLE usuarios (google_id TEXT, nombre TEXT, email TEXT, email_hash TEXT);
CREATE TABLE viajes (
    id TEXT, conductor_id TEXT, origen TEXT, destino TEXT,
    fecha_salida TEXT, fecha_salida_local TEXT, estado TEXT,
    asientos_totales INTEGER, asientos_disponibles INTEGER,
    precio_por_asiento REAL, tipo_vehiculo TEXT, acepta_paquetes INTEGER,
    creado TEXT
);
CREATE TABLE solicitudes_reserva (
    id TEXT, viaje_id TEXT, pasajero_id TEXT, cantidad_asientos INTEGER,
    asientos_ids TEXT, estado TEXT, creado TEXT, actualizado TEXT, metodo_pago TEXT
);
INSERT INTO usuarios (google_id, nombre, email) VALUES ('c1', 'Carlos', 'carlos@example.com');
INSERT INTO usuarios (google_id, nombre, email) VALUES ('p1', 'Ana', 'ana@example.com');
INSERT INTO viajes VALUES (
    'v1', 'c1', 'Bell Ville', 'Villa María', '2026-12-10T10:00:00',
    '2026-12-10', 'publicado', 4, 3, 1500, 'auto', 1, '2026-11-01'
);
INSERT INTO solicitudes_reserva VALUES (
    'r1', 'v1', 'p1', 1, '["seat-1"]', 'pendiente',
    '2026-11-02', '2026-11-03', 'efectivo'
);
"""


def _conexion(monkeypatch):
    con = sqlite3.connect(":memory:")
    _crear_esquema(con)
    _inyectar_servicios(monkeypatch, con)
    return con


def _crear_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_VIAJES_RESERVAS)


def _inyectar_servicios(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        yield con
    for servicio in (viajes_service, reservas_service):
        monkeypatch.setattr(servicio, "conexion", abrir)
        monkeypatch.setattr(
            servicio, "_autorizar_admin", lambda token: {"sub": "admin"}
        )


def test_listar_viajes_filtra_por_origen_y_presenta_conductor(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = viajes_service.listar_viajes("bell ville", 50, 0, "token-admin")

    assert resultado["total"] == 1
    assert resultado["items"][0]["id"] == "v1"
    assert resultado["items"][0]["conductor"] == "Carlos"
    assert resultado["items"][0]["cantidad_reservas"] == 1
    con.close()


def test_listar_reservas_filtra_por_pasajero_y_presenta_viaje(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = reservas_service.listar_reservas("Ana", 50, 0, "token-admin")

    assert resultado["total"] == 1
    assert resultado["items"][0]["id"] == "r1"
    assert resultado["items"][0]["pasajero"] == "Ana"
    assert resultado["items"][0]["conductor"] == "Carlos"
    assert resultado["items"][0]["estado"] == "pendiente"
    con.close()


def test_listar_reservas_pendientes_filtra_y_prioriza_mayor_espera(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute(
        """INSERT INTO solicitudes_reserva VALUES (
            'r2', 'v1', 'p1', 1, '["seat-2"]', 'aceptada',
            '2026-11-04', '2026-11-05', 'efectivo'
        )"""
    )
    con.execute(
        """INSERT INTO solicitudes_reserva VALUES (
            'r0', 'v1', 'p1', 1, '["seat-3"]', 'pendiente',
            '2026-10-30', '2026-11-06', 'efectivo'
        )"""
    )
    con.commit()

    resultado = reservas_service.listar_reservas(
        "", 50, 0, "token-admin", "pendiente",
    )

    assert resultado["total"] == 2
    assert [item["id"] for item in resultado["items"]] == ["r0", "r1"]
    assert all(item["estado"] == "pendiente" for item in resultado["items"])
    con.close()


def test_rutas_admin_conservan_paths_y_nombres_de_operacion() -> None:
    viaje = {
        (ruta.path, metodo, ruta.name)
        for ruta in router_viajes.router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    reserva = {
        (ruta.path, metodo, ruta.name)
        for ruta in router_reservas.router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert (
        "/mobile/soporte/admin/viajes", "GET", "admin_viajes"
    ) in viaje
    assert (
        "/mobile/soporte/admin/reservas", "GET", "admin_reservas"
    ) in reserva
