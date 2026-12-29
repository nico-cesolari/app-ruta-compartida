# Archivo: backend/test_eventos_modulares.py
"""Pruebas del repositorio del catálogo de Eventos."""
from __future__ import annotations

import sqlite3

import modulos.viajes.persistencia.eventos as repositorio_eventos


def _conexion_eventos() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY, creador_id TEXT, nombre TEXT, ubicacion TEXT,
            fecha_inicio TEXT, descripcion TEXT, imagen_url TEXT, icono TEXT, creado TEXT,
            estado_moderacion TEXT NOT NULL DEFAULT 'aprobado',
            moderado_por TEXT, moderado_en TEXT
        );
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, estado TEXT, fecha_salida TEXT,
            origen_evento_id TEXT, destino_evento_id TEXT
        );
        """
    )
    return con


def _insertar_viajes_evento(con: sqlite3.Connection) -> None:
    con.execute(
        """INSERT INTO eventos (
            id, creador_id, nombre, ubicacion, fecha_inicio, descripcion,
            imagen_url, icono, creado, estado_moderacion
        ) VALUES (
            'evento-1', 'usuario-1', 'Festival Ruta', 'Bell Ville',
            '2026-12-10', '', NULL, NULL, '2026-11-01', 'aprobado'
        )"""
    )
    con.executemany(
        """INSERT INTO viajes
           (id, estado, fecha_salida, origen_evento_id, destino_evento_id)
           VALUES (?, ?, ?, ?, ?)""",
        [
            ("ida", "publicado", "2026-12-10T10:00:00+00:00", None, "evento-1"),
            ("vuelta", "publicado", "2026-12-10T20:00:00+00:00", "evento-1", None),
            ("borrador", "borrador", "2026-12-10T08:00:00+00:00", None, "evento-1"),
            ("pasado", "publicado", "2026-10-01T08:00:00+00:00", None, "evento-1"),
        ],
    )


def test_persistir_y_filtrar_eventos() -> None:
    con = _conexion_eventos()
    repositorio_eventos.insertar_evento(con, {
        "id": "evento-1", "creador_id": "usuario-1", "nombre": "Festival Ruta",
        "ubicacion": "Bell Ville", "fecha_inicio": "2026-12-10",
        "descripcion": "", "imagen_url": None, "icono": None, "creado": "2026-11-01",
    })
    repositorio_eventos.insertar_evento(con, {
        "id": "evento-2", "creador_id": "usuario-1", "nombre": "Recital",
        "ubicacion": "Villa María", "fecha_inicio": None,
        "descripcion": "", "imagen_url": None, "icono": None, "creado": "2026-11-01",
    })
    resultados = repositorio_eventos.listar_eventos(con, None, "2026-12-01", "2026-12-31")
    assert [fila["id"] for fila in resultados] == ["evento-1", "evento-2"]
    assert repositorio_eventos.obtener_evento(con, "evento-1")["nombre"] == "Festival Ruta"
    con.close()


def test_listar_viajes_de_evento_devuelve_sentido_y_omite_no_publicados() -> None:
    con = _conexion_eventos()
    _insertar_viajes_evento(con)
    resultados = repositorio_eventos.listar_viajes_de_evento(
        con, "evento-1", "2026-11-01T00:00:00+00:00"
    )
    sentidos = [(fila["id"], fila["sentido"]) for fila in resultados]
    assert sentidos == [("ida", "IDA"), ("vuelta", "VUELTA")]
    con.close()
