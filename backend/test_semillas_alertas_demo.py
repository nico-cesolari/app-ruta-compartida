# Archivo: backend/test_semillas_alertas_demo.py
"""Prueba aislada de las alertas demo: cantidad, filtros geográficos e idempotencia."""
from __future__ import annotations

import sqlite3

from semillas.alertas import sembrar_alertas_demo
from semillas.datos import crear_datos_demo


def _base_demo() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        "CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)"
    )
    con.execute(
        """CREATE TABLE solicitudes_viaje (
            id TEXT PRIMARY KEY,
            pasajero_id TEXT NOT NULL REFERENCES usuarios(google_id),
            origen TEXT NOT NULL,
            destino TEXT NOT NULL,
            fecha_salida TEXT NOT NULL,
            estado TEXT NOT NULL,
            creado TEXT NOT NULL,
            hora_salida TEXT,
            cantidad_pasajeros INTEGER NOT NULL DEFAULT 1,
            evento_id TEXT,
            evento_nombre TEXT,
            evento_ubicacion TEXT,
            codigo_compartir TEXT
        )"""
    )
    datos = crear_datos_demo()
    con.executemany(
        "INSERT INTO usuarios (google_id) VALUES (?)",
        [(datos.pasajero["google_id"],), (datos.pasajero_dos["google_id"],)],
    )
    return con


def test_seed_crea_alertas_futuras_visibles_en_villa_maria_y_es_idempotente():
    con = _base_demo()
    datos = crear_datos_demo()

    sembrar_alertas_demo(con, datos)
    sembrar_alertas_demo(con, datos)

    filas = con.execute(
        "SELECT * FROM solicitudes_viaje WHERE id LIKE 'demo-alerta-%' ORDER BY id"
    ).fetchall()
    assert len(filas) == 4
    assert all(fila["estado"] == "activa" for fila in filas)
    assert all(
        "Villa María" in fila["origen"] or "Villa María" in fila["destino"]
        for fila in filas
    )
    assert {fila["cantidad_pasajeros"] for fila in filas} == {1, 2, 3, 4}
    assert any(fila["hora_salida"] is None for fila in filas)
    assert any(fila["evento_id"] == datos.evento_penas for fila in filas)
    con.close()
