# Archivo: backend/test_persistencia_asientos_lotes.py
"""Regresiones del uso de escrituras por lote en reservas y asientos."""

from __future__ import annotations

import json
import sqlite3

from modulos.viajes.persistencia import asientos as repositorio_asientos
from modulos.viajes.persistencia import solicitudes as repositorio_solicitudes


class ConexionContada:
    def __init__(self, conexion):
        self.conexion = conexion
        self.execute_count = 0
        self.executemany_count = 0
        self.lotes = []

    def execute(self, consulta, parametros=()):
        self.execute_count += 1
        return self.conexion.execute(consulta, parametros)

    def executemany(self, consulta, parametros):
        self.executemany_count += 1
        filas = list(parametros)
        self.lotes.append(filas)
        return self.conexion.executemany(consulta, filas)


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    return con


def test_reserva_persiste_asientos_e_identidades_con_dos_lotes():
    con = _conexion()
    con.executescript("""
        CREATE TABLE solicitudes_asientos_activos (
            viaje_id TEXT NOT NULL, solicitud_id TEXT NOT NULL, asiento_id TEXT NOT NULL,
            PRIMARY KEY (viaje_id, asiento_id), UNIQUE (solicitud_id, asiento_id)
        );
        CREATE TABLE solicitudes_identidades_activas (
            solicitud_id TEXT NOT NULL, identidad_hash TEXT NOT NULL,
            PRIMARY KEY (solicitud_id, identidad_hash)
        );
    """)
    contada = ConexionContada(con)

    repositorio_solicitudes.registrar_asientos_activos(
        contada, "viaje-1", "reserva-1", ["seat-a", "seat-b", "seat-c"],
    )
    repositorio_solicitudes.registrar_identidades_activas(
        contada, "reserva-1", ["hash-b", "hash-a", "hash-b"],
    )

    assert contada.execute_count == 0
    assert contada.executemany_count == 2
    assert len(contada.lotes[0]) == 3
    assert contada.lotes[1] == [
        ("reserva-1", "hash-a"),
        ("reserva-1", "hash-b"),
    ]
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_asientos_activos"
    ).fetchone()[0] == 3
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas"
    ).fetchone()[0] == 2
    con.close()


def test_reconciliacion_sincroniza_asientos_con_un_solo_lote():
    con = _conexion()
    con.executescript("""
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL,
            estado TEXT NOT NULL, asientos_ids TEXT
        );
        CREATE TABLE solicitudes_asientos_activos (
            viaje_id TEXT NOT NULL, solicitud_id TEXT NOT NULL, asiento_id TEXT NOT NULL,
            PRIMARY KEY (viaje_id, asiento_id), UNIQUE (solicitud_id, asiento_id)
        );
        INSERT INTO solicitudes_reserva
            (id, viaje_id, estado, asientos_ids)
        VALUES ('reserva-1', 'viaje-1', 'pendiente', '[]');
    """)
    contada = ConexionContada(con)

    repositorio_asientos.guardar_asientos_reserva(
        contada, "reserva-1",
        json.dumps([" seat-a ", "seat-a", "", "seat-b", 123]),
    )

    assert contada.executemany_count == 1
    assert contada.lotes == [[
        ("viaje-1", "reserva-1", "seat-a"),
        ("viaje-1", "reserva-1", "seat-b"),
    ]]
    filas = con.execute(
        """SELECT asiento_id FROM solicitudes_asientos_activos
           ORDER BY asiento_id"""
    ).fetchall()
    assert [fila["asiento_id"] for fila in filas] == ["seat-a", "seat-b"]
    assert json.loads(con.execute(
        "SELECT asientos_ids FROM solicitudes_reserva WHERE id = 'reserva-1'"
    ).fetchone()["asientos_ids"]) == [" seat-a ", "seat-a", "", "seat-b", 123]
    con.close()
