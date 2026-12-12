# Archivo: backend/test_fechas_iso.py
"""Pruebas de normalización y backfill de timestamps ISO-8601 UTC."""

import sqlite3

from compartido.fechas import (
    epoch_a_iso_utc,
    migrar_columna_timestamp_iso,
    normalizar_iso_utc,
)


def test_epoch_se_convierte_a_iso_utc_sin_dependencia_del_huso_del_servidor():
    assert epoch_a_iso_utc(0) == "1970-01-01T00:00:00.000000Z"


def test_iso_naive_se_interpreta_como_utc():
    assert normalizar_iso_utc("2026-01-02T03:04:05") == "2026-01-02T03:04:05.000000Z"


def test_iso_con_offset_se_normaliza_a_utc():
    assert normalizar_iso_utc("2026-01-02T00:04:05-03:00") == "2026-01-02T03:04:05.000000Z"


def test_migracion_de_timestamp_es_idempotente():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        "CREATE TABLE registros (id TEXT PRIMARY KEY, creado INTEGER NOT NULL)"
    )
    con.executemany(
        "INSERT INTO registros (id, creado) VALUES (?, ?)",
        [("a", 0), ("b", 1760000000)],
    )

    assert migrar_columna_timestamp_iso(
        con, "registros", "id", "creado", "creado_iso",
    ) == 2
    primero = [
        tuple(fila)
        for fila in con.execute("SELECT id, creado_iso FROM registros ORDER BY id")
    ]
    assert migrar_columna_timestamp_iso(
        con, "registros", "id", "creado", "creado_iso",
    ) == 0
    segundo = [
        tuple(fila)
        for fila in con.execute("SELECT id, creado_iso FROM registros ORDER BY id")
    ]

    assert primero == segundo
    assert primero[0] == ("a", "1970-01-01T00:00:00.000000Z")
    con.close()
