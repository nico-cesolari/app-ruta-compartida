# Archivo: backend/test_migraciones_p1.py
"""Migraciones de identidad compatibles y conflictos de correo aislados."""

import sqlite3

from compartido.migraciones import _normalizar_correo_hash_unico, _normalizar_timestamps_texto


def test_migracion_de_correo_aisla_duplicados_y_aplica_indice_unico():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, email_hash TEXT, creado TEXT,
            eliminada_en TEXT
        );
        INSERT INTO usuarios VALUES
            ('cuenta-antigua', 'hash-igual', '2024-01-01T00:00:00Z', NULL),
            ('cuenta-nueva', 'hash-igual', '2025-01-01T00:00:00Z', NULL),
            ('cuenta-borrada', 'hash-igual', '2024-02-01T00:00:00Z', '2026-01-01T00:00:00Z');
        """
    )
    _normalizar_correo_hash_unico(con)
    filas = con.execute(
        "SELECT google_id, email_hash, email_conflicto FROM usuarios ORDER BY google_id"
    ).fetchall()
    resultado = {fila["google_id"]: (fila["email_hash"], fila["email_conflicto"]) for fila in filas}
    assert resultado["cuenta-antigua"] == ("hash-igual", 0)
    assert resultado["cuenta-nueva"] == (None, 1)
    assert resultado["cuenta-borrada"] == ("hash-igual", 0)
    try:
        con.execute(
            "INSERT INTO usuarios (google_id,email_hash,creado) VALUES ('otra','hash-igual','2026-01-01')"
        )
        raise AssertionError("El índice permite dos cuentas activas con el mismo correo.")
    except sqlite3.IntegrityError:
        pass
    con.close()


def test_migracion_timestamps_canoniza_valores_sin_zona_y_offsets():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (id TEXT PRIMARY KEY, fecha_salida TEXT, creado TEXT);
        INSERT INTO viajes VALUES
            ('v1','2026-11-23T10:00:00+00:00','2026-11-23T07:00:00'),
            ('v2','2026-11-23T08:00:00-02:00','2026-11-23T11:00:00Z');
        """
    )
    _normalizar_timestamps_texto(con)
    filas = {
        fila["id"]: (fila["fecha_salida"], fila["creado"])
        for fila in con.execute("SELECT * FROM viajes")
    }
    assert filas["v1"] == ("2026-11-23T10:00:00.000000Z", "2026-11-23T07:00:00.000000Z")
    assert filas["v2"] == ("2026-11-23T10:00:00.000000Z", "2026-11-23T11:00:00.000000Z")
    con.close()
