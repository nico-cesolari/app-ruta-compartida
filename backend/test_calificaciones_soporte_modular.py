# Archivo: backend/test_calificaciones_soporte_modular.py
"""Pruebas de consulta, filtrado y paginación de calificaciones."""
from __future__ import annotations

import sqlite3

from modulos.soporte.persistencia.calificaciones import listar_calificaciones


def _base_datos() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, nombre TEXT);
        CREATE TABLE calificaciones (
            id TEXT PRIMARY KEY, viaje_id TEXT, autor_id TEXT, destinatario_id TEXT,
            rol_destinatario TEXT, puntaje INTEGER, comentario TEXT, creado TEXT
        );
        INSERT INTO usuarios VALUES ('a', 'Ana'), ('b', 'Bruno');
        INSERT INTO calificaciones VALUES
            ('1', 'v1', 'a', 'b', 'conductor', 5, 'Excelente viaje', '2026-11-02'),
            ('2', 'v2', 'b', 'a', 'pasajero', 4, 'Muy buen trato', '2026-11-03'),
            ('3', 'v3', 'a', 'b', 'conductor', 2, 'Demora', '2026-11-04');
        """
    )
    return con


def test_lista_total_y_paginacion_sin_filtro() -> None:
    con = _base_datos()
    items, total = listar_calificaciones(con, None, 2, 0)
    assert total == 3
    assert [item["id"] for item in items] == ["3", "2"]
    con.close()


def test_filtra_por_nombre_y_por_comentario() -> None:
    con = _base_datos()
    por_nombre, total_nombre = listar_calificaciones(con, "%ana%", 10, 0)
    por_comentario, total_comentario = listar_calificaciones(con, "%demora%", 10, 0)
    assert total_nombre == 3
    assert all(item["autor"] == "Ana" or item["destinatario"] == "Ana" for item in por_nombre)
    assert total_comentario == 1
    assert por_comentario[0]["id"] == "3"
    con.close()
