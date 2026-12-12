# Archivo: backend/test_busqueda_global_soporte.py
"""Pruebas de búsqueda global del panel administrativo."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.soporte.rutas import consultas
from modulos.soporte.persistencia import reservas_panel, viajes_panel


def test_busqueda_global_encuentra_ids_de_cada_dominio(monkeypatch) -> None:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (google_id TEXT, nombre TEXT, ciudad TEXT, email_hash TEXT);
        CREATE TABLE viajes (id TEXT, origen TEXT, destino TEXT, estado TEXT, conductor_id TEXT, creado TEXT);
        CREATE TABLE solicitudes_reserva (id TEXT, viaje_id TEXT, pasajero_id TEXT, estado TEXT, actualizado TEXT);
        CREATE TABLE tickets_soporte (id TEXT, asunto TEXT, tipo TEXT, estado TEXT, creado TEXT);
        INSERT INTO usuarios VALUES ('user-123', 'Lucía Demo', 'Leones', 'hash');
        INSERT INTO viajes VALUES ('viaje-123', 'Leones', 'Villa María', 'publicado', 'user-123', '2026-12-01');
        INSERT INTO solicitudes_reserva VALUES ('reserva-123', 'viaje-123', 'user-123', 'pendiente', '2026-12-01');
        INSERT INTO tickets_soporte VALUES ('SP-12345678', 'Error de perfil', 'problema', 'nuevo', '2026-12-01');
        """
    )

    @contextmanager
    def abrir():
        yield con

    monkeypatch.setattr(consultas, "conexion", abrir)
    monkeypatch.setattr(consultas, "_autorizar_admin", lambda token: {"sub": "admin"})

    for identificador, tipo in (
        ("user-123", "usuario"),
        ("viaje-123", "viaje"),
        ("reserva-123", "reserva"),
        ("SP-12345678", "ticket"),
    ):
        respuesta = consultas.admin_busqueda_global(identificador, 5, "token-admin")
        assert any(
            fila["id"] == identificador and fila["tipo"] == tipo
            for fila in respuesta["items"]
        )

    con.close()


def test_filtros_de_tablas_permiten_buscar_por_id() -> None:
    where_viajes, parametros_viajes = viajes_panel._filtro_viajes("viaje-123")
    assert "COALESCE(v.id" in where_viajes
    assert len(parametros_viajes) == 5

    where_reservas, parametros_reservas = reservas_panel._filtro_reservas("reserva-123")
    assert "COALESCE(r.id" in where_reservas
    assert "COALESCE(r.viaje_id" in where_reservas
    assert len(parametros_reservas) == 9
