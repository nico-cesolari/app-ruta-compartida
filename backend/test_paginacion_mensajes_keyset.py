# Archivo: backend/test_paginacion_mensajes_keyset.py
"""Pruebas de paginación keyset del historial de mensajes."""

from modulos.mensajeria.persistencia import conversaciones as repositorio


def _crear_conexion():
    import sqlite3

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, nombre TEXT, foto TEXT);
           CREATE TABLE conversaciones (id TEXT PRIMARY KEY);
           CREATE TABLE mensajes (
               id TEXT PRIMARY KEY, conversacion_id TEXT, autor_id TEXT,
               contenido TEXT, creado TEXT, leido INTEGER DEFAULT 0
           );
           INSERT INTO usuarios VALUES ('u1', 'Ana', NULL);
           INSERT INTO conversaciones VALUES ('c1');
           INSERT INTO mensajes VALUES
             ('msg-a', 'c1', 'u1', 'A', '2026-11-22T10:00:00+00:00', 0),
             ('msg-b', 'c1', 'u1', 'B', '2026-11-22T10:00:00+00:00', 0),
             ('msg-c', 'c1', 'u1', 'C', '2026-11-22T10:00:00+00:00', 0),
             ('msg-d', 'c1', 'u1', 'D', '2026-11-22T11:00:00+00:00', 0);"""
    )
    return con


def test_cursor_compuesto_no_repite_ni_omite_mensajes_con_misma_fecha():
    con = _crear_conexion()
    primera = repositorio.listar_pagina_mensajes(con, "viaje", "c1", None, 2)
    assert [fila["id"] for fila in primera] == ["msg-c", "msg-d"]

    cursor = repositorio.codificar_cursor_mensajes(
        primera[0]["creado"], primera[0]["id"],
    )
    segunda = repositorio.listar_pagina_mensajes(
        con, "viaje", "c1", cursor, 2,
    )
    assert [fila["id"] for fila in segunda] == ["msg-a", "msg-b"]
    assert set(fila["id"] for fila in primera).isdisjoint(
        fila["id"] for fila in segunda
    )
    con.close()


def test_cursor_compuesto_se_codifica_y_decodifica_exactamente():
    creado = "2026-11-22T10:00:00+00:00"
    token = repositorio.codificar_cursor_mensajes(creado, "mensaje-123")

    assert token.startswith("v1.")
    assert repositorio._decodificar_cursor_mensajes(token) == (
        creado, "mensaje-123",
    )


def test_cursor_historico_por_fecha_sigue_siendo_compatible():
    assert repositorio._decodificar_cursor_mensajes(
        "2026-11-22T10:00:00+00:00"
    ) == ("2026-11-22T10:00:00+00:00", None)
