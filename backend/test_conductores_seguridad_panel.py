# Archivo: backend/test_conductores_seguridad_panel.py
"""Pruebas del panel agregado de seguridad comunitaria de conductores."""
from __future__ import annotations

import sqlite3

from modulos.soporte.persistencia.conductores_seguridad import (
    listar_conductores,
    resumen_conductores,
)


def _base() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, nombre TEXT, email TEXT, ciudad TEXT, email_hash TEXT);
        CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TABLE viajes (id TEXT, conductor_id TEXT);
        CREATE TABLE reportes_mensajes (
          id TEXT, reportador_id TEXT, chat_tipo TEXT, conversacion_id TEXT,
          mensaje_id TEXT, motivo TEXT, creado TEXT
        );
        CREATE TABLE mensajes (id TEXT, autor_id TEXT, contenido TEXT);
        CREATE TABLE mensajes_amigos (id TEXT, autor_id TEXT, contenido TEXT);
        CREATE TABLE revisiones_reportes (
          reporte_id TEXT, estado TEXT, nota_interna TEXT, revisado_por TEXT, actualizado TEXT
        );
        CREATE TABLE usuarios_bloqueados (bloqueador_id TEXT, bloqueado_id TEXT, creado TEXT);
        CREATE TABLE calificaciones (
          id TEXT, destinatario_id TEXT, rol_destinatario TEXT, puntaje INTEGER, creado TEXT
        );
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('d1', 'Conductor Uno', 'uno@example.com', 'Leones');
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('d2', 'Conductor Dos', 'dos@example.com', 'Villa María');
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('p1', 'Pasajero Uno', 'pasajero@example.com', 'Leones');
        INSERT INTO roles_usuario VALUES ('d1', 'conductor'), ('d2', 'conductor'), ('p1', 'pasajero');
        INSERT INTO viajes VALUES ('v1', 'd1'), ('v2', 'd1'), ('v3', 'd2');
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('p2', 'Pasajero Dos', 'p2@example.com', 'Leones');
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('p3', 'Pasajero Tres', 'p3@example.com', 'Leones');
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('p4', 'Pasajero Cuatro', 'p4@example.com', 'Leones');
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('p5', 'Pasajero Cinco', 'p5@example.com', 'Leones');
        INSERT INTO usuarios (google_id, nombre, email, ciudad) VALUES ('p6', 'Pasajero Seis', 'p6@example.com', 'Leones');
        INSERT INTO roles_usuario VALUES
          ('p2', 'pasajero'), ('p3', 'pasajero'), ('p4', 'pasajero'),
          ('p5', 'pasajero'), ('p6', 'pasajero');
        INSERT INTO mensajes VALUES ('m1', 'd1', 'contenido');
        INSERT INTO mensajes VALUES ('m2', 'd1', 'contenido');
        INSERT INTO mensajes_amigos VALUES ('ma1', 'd1', 'contenido');
        INSERT INTO reportes_mensajes VALUES
          ('rp1', 'p1', 'viaje', 'c1', 'm1', 'conducta', '2026-11-01T10:00:00+00:00'),
          ('rp2', 'p2', 'viaje', 'c1', 'm2', 'conducta', '2026-11-02T10:00:00+00:00'),
          ('rp3', 'p3', 'amigo', 'c2', 'ma1', 'spam', '2026-11-03T10:00:00+00:00');
        INSERT INTO revisiones_reportes VALUES
          ('rp1', 'pendiente', '', NULL, NULL),
          ('rp2', 'revisado', '', 'admin', '2026-11-02'),
          ('rp3', 'pendiente', '', NULL, NULL);
        INSERT INTO usuarios_bloqueados VALUES
          ('p1', 'd1', '2026-11-02T10:00:00+00:00'),
          ('p2', 'd1', '2026-11-03T10:00:00+00:00'),
          ('p3', 'd1', '2026-11-04T10:00:00+00:00'),
          ('p4', 'd1', '2026-11-05T10:00:00+00:00'),
          ('p5', 'd1', '2026-11-06T10:00:00+00:00'),
          ('d1', 'p6', '2026-11-07T10:00:00+00:00');
        INSERT INTO calificaciones VALUES
          ('c1', 'd1', 'conductor', 2, '2026-11-02T10:00:00+00:00'),
          ('c2', 'd1', 'conductor', 2, '2026-11-03T10:00:00+00:00'),
          ('c3', 'd1', 'conductor', 2, '2026-11-04T10:00:00+00:00');
        """
    )
    return con


def test_agrega_senales_solo_al_conductor_reportado() -> None:
    con = _base()
    resumen = resumen_conductores(con, "2026-08-24T00:00:00+00:00", "2026-05-26T00:00:00+00:00")
    filas, total = listar_conductores(
        con, "", "todas", 10, 0,
        "2026-08-24T00:00:00+00:00", "2026-05-26T00:00:00+00:00",
    )
    uno = next(f for f in filas if f["id"] == "d1")
    dos = next(f for f in filas if f["id"] == "d2")
    assert total == 2 and resumen["conductores"] == 2
    assert uno["reportes_recibidos_90d"] == 3
    assert uno["reportes_pendientes_90d"] == 2
    assert uno["bloqueos_recibidos_90d"] == 5
    assert uno["bloqueos_emitidos_90d"] == 1
    assert uno["promedio_calificacion_180d"] == 2.0
    assert uno["prioridad_revision"] == "alta"
    assert dos["reportes_recibidos_90d"] == 0
    assert dos["bloqueos_recibidos_90d"] == 0
    con.close()


def test_filtro_prioridad_y_busqueda_no_alteran_total_global() -> None:
    con = _base()
    filas, total = listar_conductores(
        con, "Uno", "alta", 10, 0,
        "2026-08-24T00:00:00+00:00", "2026-05-26T00:00:00+00:00",
    )
    assert total == 1 and [f["id"] for f in filas] == ["d1"]
    normales, total_normales = listar_conductores(
        con, "", "normal", 10, 0,
        "2026-08-24T00:00:00+00:00", "2026-05-26T00:00:00+00:00",
    )
    assert total_normales == 1 and normales[0]["id"] == "d2"
    con.close()
